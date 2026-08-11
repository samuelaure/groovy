package com.apimigrationlab

import grails.gorm.transactions.Transactional

@Transactional
class OrderService {

    // Returned regardless of whether validation succeeded - callers check
    // hasErrors() themselves.
    Order persistNewOrder(Order order) {
        order.save(flush: true)
        order
    }

    /**
     * Confirms a PENDING order: fails as a whole (no partial confirmation)
     * if any line item requests more than the product's available stock.
     * On success, stock is decremented for every item in the same
     * transaction as the status change.
     */
    Order confirmOrder(Order order) {
        order.items.each { OrderItem item ->
            if (item.quantity > item.product.stock) {
                throw new InsufficientStockException(order.id, item.product.sku)
            }
        }
        order.items.each { OrderItem item ->
            item.product.stock -= item.quantity
            item.product.save(failOnError: true)
        }
        order.status = OrderStatus.CONFIRMED
        order.save(failOnError: true)
        order
    }

    /**
     * Cancels an order. A SHIPPED order has already left the warehouse,
     * so cancelling it is a fulfillment/returns decision, not something
     * this API allows silently.
     */
    Order cancelOrder(Order order) {
        if (order.status == OrderStatus.SHIPPED) {
            throw new OrderAlreadyShippedException(order.id)
        }
        order.status = OrderStatus.CANCELLED
        order.save(failOnError: true)
        order
    }
}
