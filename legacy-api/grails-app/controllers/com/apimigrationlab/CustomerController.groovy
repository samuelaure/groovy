package com.apimigrationlab

import com.apimigrationlab.support.ApiError
import groovy.json.JsonOutput

class CustomerController {

    CustomerService customerService

    static allowedMethods = [index: 'GET', show: 'GET', save: 'POST']

    def index() {
        renderJson(200, Customer.list().collect { toMap(it) })
    }

    def show() {
        Customer customer = Customer.get(params.id)
        if (!customer) {
            renderJson(404, ApiError.notFound('Customer', params.id))
            return
        }
        renderJson(200, toMap(customer))
    }

    def save() {
        Customer customer = customerService.create(request.JSON)
        if (customer.hasErrors()) {
            renderJson(422, ApiError.validation(customer.errors))
            return
        }
        renderJson(201, toMap(customer))
    }

    static Map toMap(Customer c) {
        [id: c.id, name: c.name, email: c.email]
    }

    private void renderJson(int status, Object payload) {
        render(status: status, contentType: 'application/json', text: JsonOutput.toJson(payload))
    }
}
