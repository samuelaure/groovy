package com.apimigrationlab

import grails.gorm.transactions.Transactional
import org.springframework.dao.DataIntegrityViolationException

@Transactional
class ProductService {

    // Returned regardless of whether validation succeeded - callers check
    // hasErrors() themselves, since a plain controller action has no open
    // transaction of its own to flush a save() against.
    Product create(Map params) {
        Product product = new Product(params)
        product.save(flush: true)
        product
    }

    Product update(Product product, Map params) {
        product.properties = params
        product.save(flush: true)
        product
    }

    // Returns false (rather than letting the FK violation surface as a 500)
    // when the product is still referenced by existing order items - a
    // product that has been ordered is part of order history and should not
    // silently disappear from it.
    boolean delete(Product product) {
        try {
            product.delete(flush: true)
            true
        } catch (DataIntegrityViolationException ignored) {
            false
        }
    }
}
