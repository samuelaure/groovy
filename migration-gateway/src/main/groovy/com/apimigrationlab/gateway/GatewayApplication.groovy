package com.apimigrationlab.gateway

import org.springframework.boot.SpringApplication
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.EnableConfigurationProperties

@SpringBootApplication
@EnableConfigurationProperties(GatewayProperties)
class GatewayApplication {
    static void main(String[] args) {
        SpringApplication.run(GatewayApplication, args)
    }
}
