package com.apimigrationlab.gateway

import spock.lang.Specification
import spock.lang.TempDir

import java.nio.file.Files
import java.nio.file.Path

class RoutingTableSpec extends Specification {

    @TempDir
    Path tempDir

    void "loads resource-to-target mappings from a routing.yml file"() {
        given:
        Path file = tempDir.resolve('routing.yml')
        Files.writeString(file, '''
routes:
  customers: legacy
  products: new
''')
        RoutingTable table = new RoutingTable(file.toString())

        when:
        table.load()

        then:
        table.targetFor('customers') == Optional.of('legacy')
        table.targetFor('products') == Optional.of('new')
        table.targetFor('orders') == Optional.empty()
    }

    void "fails fast if the routing config file does not exist"() {
        given:
        RoutingTable table = new RoutingTable(tempDir.resolve('missing.yml').toString())

        when:
        table.load()

        then:
        thrown(IllegalStateException)
    }
}
