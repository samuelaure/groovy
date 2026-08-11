package com.apimigrationlab

import com.apimigrationlab.support.ApiError
import groovy.json.JsonOutput

class OrderController {

    OrderService orderService

    static allowedMethods = [index: 'GET', show: 'GET', save: 'POST', confirm: 'POST', cancel: 'POST']

    def index() {
        renderJson(200, Order.list().collect { toMap(it) })
    }

    def show() {
        Order order = Order.get(params.id)
        if (!order) {
            renderJson(404, ApiError.notFound('Order', params.id))
            return
        }
        renderJson(200, toMap(order))
    }

    def save() {
        def payload = request.JSON
        Customer customer = payload.customerId ? Customer.get(payload.customerId) : null
        if (!customer) {
            renderJson(422, ApiError.validation("customerId ${payload.customerId} does not reference an existing customer".toString()))
            return
        }

        Order order = new Order(customer: customer)
        try {
            (payload.items ?: []).each { itemPayload ->
                Product product = Product.get(itemPayload.productId)
                if (!product) {
                    throw new IllegalArgumentException("productId ${itemPayload.productId} does not reference an existing product".toString())
                }
                order.addToItems(new OrderItem(product: product, quantity: itemPayload.quantity as Integer, unitPrice: product.price))
            }
        } catch (IllegalArgumentException e) {
            renderJson(422, ApiError.validation(e.message))
            return
        }

        order = orderService.persistNewOrder(order)
        if (order.hasErrors()) {
            renderJson(422, ApiError.validation(order.errors))
            return
        }
        renderJson(201, toMap(order))
    }

    def confirm() {
        Order order = Order.get(params.id)
        if (!order) {
            renderJson(404, ApiError.notFound('Order', params.id))
            return
        }
        try {
            orderService.confirmOrder(order)
            renderJson(200, toMap(order))
        } catch (InsufficientStockException e) {
            renderJson(409, ApiError.conflict(e.message))
        }
    }

    def cancel() {
        Order order = Order.get(params.id)
        if (!order) {
            renderJson(404, ApiError.notFound('Order', params.id))
            return
        }
        try {
            orderService.cancelOrder(order)
            renderJson(200, toMap(order))
        } catch (OrderAlreadyShippedException e) {
            renderJson(409, ApiError.conflict(e.message))
        }
    }

    static Map toMap(Order o) {
        [
            id      : o.id,
            status  : o.status.name(),
            customer: [id: o.customer.id, name: o.customer.name, email: o.customer.email],
            items   : o.items.collect { OrderItem item ->
                [id: item.id, productId: item.product.id, sku: item.product.sku, quantity: item.quantity, unitPrice: item.unitPrice]
            }
        ]
    }

    private void renderJson(int status, Object payload) {
        render(status: status, contentType: 'application/json', text: JsonOutput.toJson(payload))
    }
}
