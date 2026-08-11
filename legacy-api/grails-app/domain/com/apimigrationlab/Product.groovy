package com.apimigrationlab

import grails.gorm.annotation.Entity

@Entity
class Product implements Serializable {

    String name
    String sku
    BigDecimal price
    Integer stock

    static constraints = {
        name blank: false
        sku blank: false, unique: true
        price scale: 2, min: 0.0G
        stock min: 0
    }

    static mapping = {
        table 'product'
    }
}
