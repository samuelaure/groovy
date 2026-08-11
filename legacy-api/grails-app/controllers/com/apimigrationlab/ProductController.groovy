package com.apimigrationlab

import com.apimigrationlab.support.ApiError
import groovy.json.JsonOutput

class ProductController {

    static allowedMethods = [index: 'GET', show: 'GET', save: 'POST', update: 'PUT', delete: 'DELETE']

    def index() {
        renderJson(200, Product.list().collect { toMap(it) })
    }

    def show() {
        Product product = Product.get(params.id)
        if (!product) {
            renderJson(404, ApiError.notFound('Product', params.id))
            return
        }
        renderJson(200, toMap(product))
    }

    def save() {
        Product product = new Product(request.JSON)
        if (!product.save()) {
            renderJson(422, ApiError.validation(product.errors))
            return
        }
        renderJson(201, toMap(product))
    }

    def update() {
        Product product = Product.get(params.id)
        if (!product) {
            renderJson(404, ApiError.notFound('Product', params.id))
            return
        }
        product.properties = request.JSON
        if (!product.save()) {
            renderJson(422, ApiError.validation(product.errors))
            return
        }
        renderJson(200, toMap(product))
    }

    def delete() {
        Product product = Product.get(params.id)
        if (!product) {
            renderJson(404, ApiError.notFound('Product', params.id))
            return
        }
        product.delete(flush: true)
        render(status: 204)
    }

    static Map toMap(Product p) {
        [id: p.id, name: p.name, sku: p.sku, price: p.price, stock: p.stock]
    }

    private void renderJson(int status, Object payload) {
        render(status: status, contentType: 'application/json', text: JsonOutput.toJson(payload))
    }
}
