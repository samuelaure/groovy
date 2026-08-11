package com.apimigrationlab.gateway

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Where each target system lives and where to find routing.yml - the
 * "how do I reach legacy/new" half of the gateway's config. The "which
 * entity goes where" half lives in routing.yml itself (see RoutingTable),
 * kept separate so that changing a route is always its own small,
 * reviewable file, never mixed with connection settings.
 */
@ConfigurationProperties(prefix = 'gateway')
class GatewayProperties {
    Map<String, String> targets = [:]
    String routingConfigPath = 'config/routing.yml'
}
