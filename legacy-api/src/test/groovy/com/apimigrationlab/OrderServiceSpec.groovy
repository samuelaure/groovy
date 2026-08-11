package com.apimigrationlab

import grails.testing.gorm.DataTest
import grails.testing.services.ServiceUnitTest
import spock.lang.Specification

class OrderServiceSpec extends Specification implements ServiceUnitTest<OrderService>, DataTest {

    Class[] getDomainClassesToMock() { [Product, Customer, Order, OrderItem] }

    Customer customer
    Product product

    def setup() {
        customer = new Customer(name: 'Ada Lovelace', email: 'ada@example.com').save(flush: true)
        product = new Product(name: 'Widget', sku: 'WID-1', price: 9.99, stock: 5).save(flush: true)
    }

    private Order pendingOrderFor(int quantity) {
        Order order = new Order(customer: customer)
        order.addToItems(new OrderItem(product: product, quantity: quantity, unitPrice: product.price))
        order.save(flush: true, failOnError: true)
        order
    }

    void "confirming an order decrements stock for each item"() {
        given:
        Order order = pendingOrderFor(3)

        when:
        service.confirmOrder(order)

        then:
        order.status == OrderStatus.CONFIRMED
        product.stock == 2
    }

    void "confirming an order that exceeds available stock fails without changing stock or status"() {
        given:
        Order order = pendingOrderFor(6)

        when:
        service.confirmOrder(order)

        then:
        InsufficientStockException e = thrown(InsufficientStockException)
        e.message.contains('WID-1')
        order.status == OrderStatus.PENDING
        product.stock == 5
    }

    void "cancelling a PENDING order sets it to CANCELLED"() {
        given:
        Order order = pendingOrderFor(1)

        when:
        service.cancelOrder(order)

        then:
        order.status == OrderStatus.CANCELLED
    }

    void "cancelling a SHIPPED order is not allowed"() {
        given:
        Order order = pendingOrderFor(1)
        order.status = OrderStatus.SHIPPED
        order.save(flush: true)

        when:
        service.cancelOrder(order)

        then:
        OrderAlreadyShippedException e = thrown(OrderAlreadyShippedException)
        order.status == OrderStatus.SHIPPED
    }
}
