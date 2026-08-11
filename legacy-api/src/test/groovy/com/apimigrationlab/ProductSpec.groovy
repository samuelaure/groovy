package com.apimigrationlab

import grails.testing.gorm.DataTest
import spock.lang.Specification

class ProductSpec extends Specification implements DataTest {

    Class[] getDomainClassesToMock() { [Product] }

    void "a product with valid fields saves successfully"() {
        when:
        Product product = new Product(name: 'Widget', sku: 'WID-1', price: 9.99, stock: 10).save(flush: true)

        then:
        product.id != null
    }

    void "sku must be unique"() {
        given:
        new Product(name: 'Widget', sku: 'WID-1', price: 9.99, stock: 10).save(flush: true)

        when:
        Product duplicate = new Product(name: 'Other widget', sku: 'WID-1', price: 5.0, stock: 1)
        duplicate.validate()

        then:
        duplicate.errors['sku'] != null
    }

    void "stock cannot be negative"() {
        when:
        Product product = new Product(name: 'Widget', sku: 'WID-2', price: 9.99, stock: -1)
        product.validate()

        then:
        product.errors['stock'] != null
    }
}
