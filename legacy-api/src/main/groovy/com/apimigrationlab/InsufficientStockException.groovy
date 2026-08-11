package com.apimigrationlab

class InsufficientStockException extends RuntimeException {
    InsufficientStockException(Long orderId, String sku) {
        super("Order ${orderId} cannot be confirmed: insufficient stock for product ${sku}")
    }
}
