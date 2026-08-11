package com.apimigrationlab

import grails.gorm.transactions.Transactional

@Transactional
class CustomerService {

    Customer create(Map params) {
        Customer customer = new Customer(params)
        customer.save(flush: true)
        customer
    }
}
