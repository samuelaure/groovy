package com.apimigrationlab

import grails.gorm.annotation.Entity

@Entity
class Customer implements Serializable {

    String name
    String email

    static constraints = {
        name blank: false
        email blank: false, email: true, unique: true
    }

    static mapping = {
        table 'customer'
    }
}
