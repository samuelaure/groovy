# migration-gateway

The Strangler Fig routing layer: a thin Spring Boot (Groovy) service whose
only job is to forward each `/api/{resource}/**` request to whichever
backend currently owns that resource - `legacy-api` or `new-api` - per
[`config/routing.yml`](config/routing.yml), and hand back that backend's
response unchanged.

It has no domain model and no business logic of its own. Anything beyond
"decide a target, forward, return the response verbatim" belongs in
`legacy-api` or `new-api`, not here - see
[docs/adr/0002-strangler-pattern.md](../docs/adr/0002-strangler-pattern.md).

## Running it standalone

Requires JDK 17. The Gradle wrapper is committed, so no local Gradle
install is needed.

```bash
# from migration-gateway/
LEGACY_API_URL=http://localhost:8081 ./gradlew bootRun
```

Or via Docker Compose from the repo root, alongside the services it routes
to:

```bash
docker compose up legacy-db legacy-api migration-gateway
```

The gateway is then reachable at `http://localhost:8082/api/...` - compare
it against `legacy-api` directly on `http://localhost:8081/api/...`; as of
Phase 2 they must answer identically.

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `LEGACY_API_URL` | `http://legacy-api:8080` | Where "legacy" resolves to |
| `NEW_API_URL` | `http://new-api:3000` | Where "new" resolves to |
| `ROUTING_CONFIG_PATH` | `config/routing.yml` | Filesystem path to the routing table |

`config/routing.yml` decides, per resource, which of the two targets above
handles it. It's bind-mounted into the container from the repo (see the
root `docker-compose.yml`), not just baked into the image, so changing a
route is an edit + `docker compose up -d migration-gateway`, never a
rebuild. It is **not** hot-reloaded - loaded once at startup by design, so
a routing change is always a deliberate restart, not a silent runtime flip.

## Running the tests

```bash
./gradlew check
```

- `RoutingTableSpec` (Spock): unit tests for parsing `routing.yml` and
  resolving a resource to its target.
- `ProxyControllerTest` (plain JUnit 5, not Spock - see the note at the top
  of that file): boots the full app on a random port and drives it over
  real HTTP against a WireMock stand-in for a backend, asserting that
  status, headers and body all pass through unchanged, including error
  responses like 409.

## Trying it manually

With `legacy-db`, `legacy-api` and `migration-gateway` running:

```bash
# through the gateway
curl -X POST http://localhost:8082/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'

# straight to legacy-api, for comparison
curl -X POST http://localhost:8081/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'
```

Both should behave identically - same status codes, same response shape.

## Responsibility within the system

Every client request goes through this service from Phase 2 onward - it's
the single entry point that makes it possible to migrate one entity at a
time without the client ever knowing which backend actually served a given
request. See [docs/architecture.md](../docs/architecture.md) for how this
fits with `legacy-api` and `new-api` at each stage of the migration, and
[docs/migration-log.md](../docs/migration-log.md) (from Phase 3) for the
history of `routing.yml` changes.
