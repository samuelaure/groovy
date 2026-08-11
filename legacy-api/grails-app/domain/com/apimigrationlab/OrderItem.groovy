package com.apimigrationlab

import grails.gorm.annotation.Entity

@Entity
class OrderItem implements Serializable {

    Order order
    Product product
    Integer quantity
    // Price captured at purchase time - deliberately independent of Product.price,
    // which may change after this order was placed.
    BigDecimal unitPrice

    static belongsTo = [order: Order]

    static constraints = {
        product nullable: false
        quantity min: 1
        unitPrice scale: 2, min: 0.0G
    }

    static mapping = {
        table 'order_item'
    }
}
