package com.apimigrationlab.gateway

import jakarta.servlet.http.HttpServletRequest
import org.springframework.http.HttpEntity
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.http.client.ClientHttpResponse
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.client.ResponseErrorHandler
import org.springframework.web.client.RestTemplate

/**
 * The gateway's entire job: for any /api/{resource}/** request, look up
 * which backend owns that resource in routing.yml and forward the request
 * to it unchanged, then hand back whatever that backend answered - status,
 * headers and body alike. It never inspects, validates or reshapes the
 * payload; that would make it a second copy of business logic to keep in
 * sync with two backends instead of a dumb pipe.
 */
@RestController
class ProxyController {

    // Headers that are meaningful only for a single hop and must not be
    // blindly forwarded in either direction (e.g. `content-length` will be
    // recomputed by the servlet container / RestTemplate for the new body).
    private static final Set<String> HOP_BY_HOP_HEADERS = [
        'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
        'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length'
    ] as Set

    private final RoutingTable routingTable
    private final GatewayProperties properties
    private final RestTemplate restTemplate

    ProxyController(RoutingTable routingTable, GatewayProperties properties) {
        this.routingTable = routingTable
        this.properties = properties
        this.restTemplate = new RestTemplate()
        // A proxy must hand back whatever status the backend returned (404,
        // 409, 500...) rather than let RestTemplate turn 4xx/5xx into an
        // exception that then has to be unwrapped just to recover the body.
        this.restTemplate.errorHandler = new ResponseErrorHandler() {
            boolean hasError(ClientHttpResponse response) { false }
            void handleError(ClientHttpResponse response) { }
        }
    }

    @RequestMapping('/api/{resource}/**')
    ResponseEntity<byte[]> proxy(@PathVariable('resource') String resource, HttpServletRequest request) {
        String targetKey = routingTable.targetFor(resource).orElse(null)
        if (!targetKey) {
            return errorResponse(HttpStatus.NOT_FOUND, 'not_found', "No route configured for resource '${resource}'")
        }
        String baseUrl = properties.targets[targetKey]
        if (!baseUrl) {
            return errorResponse(HttpStatus.BAD_GATEWAY, 'bad_gateway', "No base URL configured for target '${targetKey}'")
        }

        String forwardUrl = baseUrl + request.requestURI + (request.queryString ? "?${request.queryString}" : '')

        HttpHeaders forwardHeaders = new HttpHeaders()
        request.headerNames.each { String name ->
            if (!HOP_BY_HOP_HEADERS.contains(name.toLowerCase())) {
                forwardHeaders.addAll(name, Collections.list(request.getHeaders(name)))
            }
        }
        byte[] requestBody = request.inputStream.bytes
        HttpEntity<byte[]> requestEntity = new HttpEntity<>(requestBody, forwardHeaders)

        ResponseEntity<byte[]> backendResponse = restTemplate.exchange(
            forwardUrl, HttpMethod.valueOf(request.method), requestEntity, byte[])

        HttpHeaders responseHeaders = new HttpHeaders()
        backendResponse.headers.each { String name, List<String> values ->
            if (!HOP_BY_HOP_HEADERS.contains(name.toLowerCase())) {
                responseHeaders.addAll(name, values)
            }
        }
        return ResponseEntity.status(backendResponse.statusCode).headers(responseHeaders).body(backendResponse.body)
    }

    private static ResponseEntity<byte[]> errorResponse(HttpStatus status, String errorCode, String message) {
        String json = /{"error":"${errorCode}","message":"${message}"}/
        ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(json.getBytes('UTF-8'))
    }
}
