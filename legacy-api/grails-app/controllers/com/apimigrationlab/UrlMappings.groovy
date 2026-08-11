package com.apimigrationlab

class UrlMappings {

    static mappings = {
        group "/api", {
            get "/products"(controller: 'product', action: 'index')
            get "/products/$id"(controller: 'product', action: 'show')
            post "/products"(controller: 'product', action: 'save')
            put "/products/$id"(controller: 'product', action: 'update')
            delete "/products/$id"(controller: 'product', action: 'delete')

            get "/customers"(controller: 'customer', action: 'index')
            get "/customers/$id"(controller: 'customer', action: 'show')
            post "/customers"(controller: 'customer', action: 'save')

            get "/orders"(controller: 'order', action: 'index')
            get "/orders/$id"(controller: 'order', action: 'show')
            post "/orders"(controller: 'order', action: 'save')
            post "/orders/$id/confirm"(controller: 'order', action: 'confirm')
            post "/orders/$id/cancel"(controller: 'order', action: 'cancel')
        }

        "/"(controller: 'application', action: 'index')
        "500"(view: '/error')
        "404"(view: '/notFound')
    }
}
