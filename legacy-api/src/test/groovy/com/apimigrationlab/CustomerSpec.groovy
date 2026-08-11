package com.apimigrationlab

import grails.testing.gorm.DataTest
import spock.lang.Specification

class CustomerSpec extends Specification implements DataTest {

    Class[] getDomainClassesToMock() { [Customer] }

    void "a customer with valid fields saves successfully"() {
        when:
        Customer customer = new Customer(name: 'Ada Lovelace', email: 'ada@example.com').save(flush: true)

        then:
        customer.id != null
    }

    void "email must look like an email"() {
        when:
        Customer customer = new Customer(name: 'Ada Lovelace', email: 'not-an-email')
        customer.validate()

        then:
        customer.errors['email'] != null
    }

    void "email must be unique"() {
        given:
        new Customer(name: 'Ada Lovelace', email: 'ada@example.com').save(flush: true)

        when:
        Customer duplicate = new Customer(name: 'Someone Else', email: 'ada@example.com')
        duplicate.validate()

        then:
        duplicate.errors['email'] != null
    }
}
