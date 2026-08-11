package com.apimigrationlab.gateway

import jakarta.annotation.PostConstruct
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import org.yaml.snakeyaml.Yaml

/**
 * Loads routing.yml once at startup: which target system ("legacy" or
 * "new") owns each resource right now. Deliberately not hot-reloaded -
 * a routing change is meant to be a reviewed commit followed by a
 * deliberate restart (docker compose up -d migration-gateway), not a
 * silent runtime flip. See docs/adr/0002-strangler-pattern.md.
 */
@Component
class RoutingTable {

    private final String configPath
    private Map<String, String> routes = [:]

    RoutingTable(@Value('${gateway.routing-config-path:config/routing.yml}') String configPath) {
        this.configPath = configPath
    }

    @PostConstruct
    void load() {
        File file = new File(configPath)
        if (!file.exists()) {
            throw new IllegalStateException("Routing config not found at ${file.absolutePath}")
        }
        Map<String, Object> parsed = file.withInputStream { new Yaml().load(it) } as Map
        Map<String, Object> rawRoutes = (parsed?.routes ?: [:]) as Map
        routes = rawRoutes.collectEntries { key, value -> [(key.toString()): value.toString()] } as Map<String, String>
    }

    Optional<String> targetFor(String resource) {
        Optional.ofNullable(routes[resource])
    }

    Map<String, String> all() {
        Collections.unmodifiableMap(routes)
    }
}
