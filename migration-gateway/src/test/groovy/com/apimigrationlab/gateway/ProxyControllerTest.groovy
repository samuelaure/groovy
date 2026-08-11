package com.apimigrationlab.gateway

import com.github.tomakehurst.wiremock.WireMockServer
import org.junit.jupiter.api.AfterAll
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Value
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.web.client.TestRestTemplate
import org.springframework.http.HttpEntity
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson
import static com.github.tomakehurst.wiremock.client.WireMock.get
import static com.github.tomakehurst.wiremock.client.WireMock.post
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo
import static org.junit.jupiter.api.Assertions.assertEquals

/**
 * Exercises the gateway over real HTTP against a WireMock stand-in for
 * legacy-api: this is what proves the proxy forwards requests and hands
 * back responses byte-for-byte, not just that its routing table lookup is
 * correct in isolation (see RoutingTableSpec for that).
 *
 * Plain JUnit 5 rather than Spock here: spock-spring's Spring integration
 * did not engage in this project's Spock/Groovy 4 combination (@Value and
 * @Autowired fields on the spec stayed unset with no error raised, so a
 * plain JUnit 5 SpringBootTest was used instead to get a reliable
 * ApplicationContext for this one full-stack test).
 *
 * Uses the project's real config/routing.yml (customers/products/orders
 * all -> legacy, per Phase 2), only pointing "legacy" at WireMock's
 * ephemeral port instead of the real legacy-api.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProxyControllerTest {

    static WireMockServer legacyStub = new WireMockServer(0)

    @BeforeAll
    static void startStub() {
        legacyStub.start()
    }

    @AfterAll
    static void stopStub() {
        legacyStub.stop()
    }

    @DynamicPropertySource
    static void registerTargets(DynamicPropertyRegistry registry) {
        registry.add('gateway.targets.legacy', { -> "http://localhost:${legacyStub.port()}".toString() })
    }

    @Value('${local.server.port}')
    int gatewayPort

    TestRestTemplate rest = new TestRestTemplate()

    @AfterEach
    void resetStub() {
        legacyStub.resetAll()
    }

    @Test
    void 'forwards a GET request for a resource routed to legacy, preserving status and body'() {
        legacyStub.stubFor(get(urlEqualTo('/api/customers/1'))
            .willReturn(aResponse().withStatus(200).withHeader('Content-Type', 'application/json').withBody('{"id":1,"name":"Ada"}')))

        ResponseEntity<String> response = rest.getForEntity("http://localhost:${gatewayPort}/api/customers/1", String)

        assertEquals(200, response.statusCode.value())
        assertEquals('{"id":1,"name":"Ada"}', response.body)
    }

    @Test
    void 'forwards a POST request body untouched and returns the backend status verbatim'() {
        legacyStub.stubFor(post(urlEqualTo('/api/customers'))
            .willReturn(aResponse().withStatus(201).withHeader('Content-Type', 'application/json').withBody('{"id":2,"name":"Grace"}')))

        HttpHeaders headers = new HttpHeaders()
        headers.contentType = MediaType.APPLICATION_JSON
        HttpEntity<String> entity = new HttpEntity<>('{"name":"Grace","email":"grace@example.com"}', headers)

        ResponseEntity<String> response = rest.postForEntity("http://localhost:${gatewayPort}/api/customers", entity, String)

        assertEquals(201, response.statusCode.value())
        assertEquals('{"id":2,"name":"Grace"}', response.body)
        legacyStub.verify(postRequestedFor(urlEqualTo('/api/customers'))
            .withRequestBody(equalToJson('{"name":"Grace","email":"grace@example.com"}')))
    }

    @Test
    void 'forwards the backend error status without altering it'() {
        legacyStub.stubFor(post(urlEqualTo('/api/orders/1/confirm'))
            .willReturn(aResponse().withStatus(409).withHeader('Content-Type', 'application/json').withBody('{"error":"conflict","message":"insufficient stock"}')))

        ResponseEntity<String> response = rest.postForEntity("http://localhost:${gatewayPort}/api/orders/1/confirm", null, String)

        assertEquals(409, response.statusCode.value())
        assertEquals('{"error":"conflict","message":"insufficient stock"}', response.body)
    }

    @Test
    void 'returns 404 for a resource with no configured route'() {
        ResponseEntity<String> response = rest.getForEntity("http://localhost:${gatewayPort}/api/unknown/1", String)

        assertEquals(404, response.statusCode.value())
    }
}
