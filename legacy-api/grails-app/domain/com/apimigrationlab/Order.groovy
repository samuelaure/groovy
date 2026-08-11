package com.apimigrationlab

import grails.gorm.annotation.Entity

@Entity
class Order implements Serializable {

    Customer customer
    OrderStatus status = OrderStatus.PENDING
    Date dateCreated
    Date lastUpdated

    static hasMany = [items: OrderItem]

    static constraints = {
        customer nullable: false
        status nullable: false
    }

    static mapping = {
        table 'order_'
        items cascade: 'all-delete-orphan'
    }
}
