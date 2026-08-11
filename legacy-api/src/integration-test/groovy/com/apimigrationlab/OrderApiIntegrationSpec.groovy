package com.apimigrationlab

import grails.testing.mixin.integration.Integration
import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import org.springframework.beans.factory.annotation.Value
import spock.lang.Specification

import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse

/**
 * Exercises the full stack (UrlMappings -> controllers -> OrderService ->
 * GORM/H2) over real HTTP, the same way a caller outside the JVM would -
 * this is what proves the API is actually usable, not just that its
 * classes compile.
 */
@Integration
class OrderApiIntegrationSpec extends Specification {

    @Value('${local.server.port}')
    int serverPort
    HttpClient http = HttpClient.newHttpClient()
    JsonSlurper json = new JsonSlurper()

    private String url(String path) { "http://localhost:${serverPort}${path}" }

    private HttpResponse<String> get(String path) {
        http.send(HttpRequest.newBuilder(URI.create(url(path))).GET().build(), HttpResponse.BodyHandlers.ofString())
    }

    private HttpResponse<String> postJson(String path, Map body) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url(path)))
            .header('Content-Type', 'application/json')
            .POST(HttpRequest.BodyPublishers.ofString(JsonOutput.toJson(body)))
            .build()
        http.send(request, HttpResponse.BodyHandlers.ofString())
    }

    void "the full happy path: create customer, product and order, then confirm it"() {
        when: 'a customer is created'
        def customerResponse = postJson('/api/customers', [name: 'Ada Lovelace', email: 'ada@example.com'])
        def customer = json.parseText(customerResponse.body())

        then:
        customerResponse.statusCode() == 201
        customer.id != null

        when: 'a product is created'
        def productResponse = postJson('/api/products', [name: 'Widget', sku: 'WID-100', price: 9.99, stock: 5])
        def product = json.parseText(productResponse.body())

        then:
        productResponse.statusCode() == 201
        product.stock == 5

        when: 'an order is placed for 3 units'
        def orderResponse = postJson('/api/orders', [customerId: customer.id, items: [[productId: product.id, quantity: 3]]])
        def order = json.parseText(orderResponse.body())

        then:
        orderResponse.statusCode() == 201
        order.status == 'PENDING'
        order.items[0].quantity == 3

        when: 'the order is confirmed'
        def confirmResponse = postJson("/api/orders/${order.id}/confirm", [:])
        def confirmed = json.parseText(confirmResponse.body())

        then: 'stock is decremented and the order is CONFIRMED'
        confirmResponse.statusCode() == 200
        confirmed.status == 'CONFIRMED'

        when: 'the product is re-fetched'
        def refetched = json.parseText(get("/api/products/${product.id}").body())

        then:
        refetched.stock == 2
    }

    void "confirming an order that exceeds stock returns 409 and leaves stock untouched"() {
        given:
        def customer = json.parseText(postJson('/api/customers', [name: 'Grace Hopper', email: 'grace@example.com']).body())
        def product = json.parseText(postJson('/api/products', [name: 'Gadget', sku: 'GAD-100', price: 4.5, stock: 2]).body())
        def order = json.parseText(postJson('/api/orders', [customerId: customer.id, items: [[productId: product.id, quantity: 5]]]).body())

        when:
        def confirmResponse = postJson("/api/orders/${order.id}/confirm", [:])

        then:
        confirmResponse.statusCode() == 409

        when:
        def refetched = json.parseText(get("/api/products/${product.id}").body())

        then:
        refetched.stock == 2
    }

    void "cancelling a SHIPPED order returns 409"() {
        given: 'an order confirmed through the API'
        def customer = json.parseText(postJson('/api/customers', [name: 'Linus Torvalds', email: 'linus@example.com']).body())
        def product = json.parseText(postJson('/api/products', [name: 'Gizmo', sku: 'GIZ-100', price: 1.0, stock: 10]).body())
        def order = json.parseText(postJson('/api/orders', [customerId: customer.id, items: [[productId: product.id, quantity: 1]]]).body())
        postJson("/api/orders/${order.id}/confirm", [:])

        and: 'it is force-marked SHIPPED directly at the domain level, as fulfillment would in a real system'
        Order.withNewTransaction {
            Order.get(order.id as Long).with { status = OrderStatus.SHIPPED; save(flush: true) }
        }

        when:
        def cancelResponse = postJson("/api/orders/${order.id}/cancel", [:])

        then:
        cancelResponse.statusCode() == 409
    }

    void "a not-found order returns 404 with an error body"() {
        when:
        def response = get('/api/orders/999999')

        then:
        response.statusCode() == 404
        json.parseText(response.body()).error == 'not_found'
    }
}
