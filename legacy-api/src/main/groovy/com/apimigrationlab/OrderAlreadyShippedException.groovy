package com.apimigrationlab

class OrderAlreadyShippedException extends RuntimeException {
    OrderAlreadyShippedException(Long orderId) {
        super("Order ${orderId} is already SHIPPED and cannot be cancelled")
    }
}
