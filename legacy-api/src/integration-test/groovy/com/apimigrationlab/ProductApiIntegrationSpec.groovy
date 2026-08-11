package com.apimigrationlab

import grails.testing.mixin.integration.Integration
import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import org.springframework.beans.factory.annotation.Value
import spock.lang.Specification

import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse

@Integration
class ProductApiIntegrationSpec extends Specification {

    @Value('${local.server.port}')
    int serverPort

    HttpClient http = HttpClient.newHttpClient()
    JsonSlurper json = new JsonSlurper()

    private String url(String path) { "http://localhost:${serverPort}${path}" }

    private HttpResponse<String> postJson(String path, Map body) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url(path)))
            .header('Content-Type', 'application/json')
            .POST(HttpRequest.BodyPublishers.ofString(JsonOutput.toJson(body)))
            .build()
        http.send(request, HttpResponse.BodyHandlers.ofString())
    }

    private HttpResponse<String> delete(String path) {
        http.send(HttpRequest.newBuilder(URI.create(url(path))).DELETE().build(), HttpResponse.BodyHandlers.ofString())
    }

    void "deleting a product with no orders returns 204"() {
        given:
        def product = json.parseText(postJson('/api/products', [name: 'Doohickey', sku: 'DOO-1', price: 2.5, stock: 10]).body())

        when:
        def response = delete("/api/products/${product.id}")

        then:
        response.statusCode() == 204
    }

    void "deleting a product that already has an order attached to it is rejected with 409"() {
        given:
        def customer = json.parseText(postJson('/api/customers', [name: 'Margaret Hamilton', email: 'margaret@example.com']).body())
        def product = json.parseText(postJson('/api/products', [name: 'Thingamajig', sku: 'THI-1', price: 3.0, stock: 10]).body())
        postJson('/api/orders', [customerId: customer.id, items: [[productId: product.id, quantity: 1]]])

        when:
        def response = delete("/api/products/${product.id}")

        then:
        response.statusCode() == 409
    }
}
