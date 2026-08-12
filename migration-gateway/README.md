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

**Status: `routing.yml` sends 100% of traffic to `new-api`** - the
migration finished in Phase 3. The gateway itself was **kept running as
the system's permanent entry point at cutover** rather than retired, even
though it no longer has a routing decision left to make - see
[docs/adr/0004-keep-gateway-post-cutover.md](../docs/adr/0004-keep-gateway-post-cutover.md)
for why.

## Running it standalone

Requires JDK 17. The Gradle wrapper is committed, so no local Gradle
install is needed.

```bash
# from migration-gateway/
NEW_API_URL=http://localhost:8083 ./gradlew bootRun
```

Or via Docker Compose from the repo root, alongside the service it
actually routes to day to day:

```bash
docker compose up new-db new-api migration-gateway
```

The gateway is reachable at `http://localhost:8082/api/...`. To also
bring up `legacy-api` for comparison (it's behind the `legacy` Docker
Compose profile since Phase 4):

```bash
docker compose --profile legacy up -d legacy-db legacy-api
```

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
  responses like 409. Deliberately routing-agnostic (both possible targets
  point at the same stub), after a real CI failure when Phase 3's routing
  changes broke an earlier version of this test that assumed everything
  always routed to `legacy` - see the `fix(migration-gateway)` commit in
  the Phase 3 history.

## Trying it manually

With `new-db`, `new-api` and `migration-gateway` running:

```bash
curl -X POST http://localhost:8082/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'
```

To compare against `legacy-api` directly (bring it up via the `legacy`
profile first):

```bash
curl -X POST http://localhost:8081/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'
```

Both should behave identically - same status codes, same response shape -
which was the whole point of routing every entity through this service
during the migration, and remains true now for whatever's left running
behind it.

## Responsibility within the system

Every client request goes through this service - it was the single entry
point that made it possible to migrate one entity at a time without the
client ever knowing which backend actually served a given request
(Phases 2-3), and it stays the single entry point post-cutover (Phase 4)
for the same reason: nothing about the client-facing contract should
change just because the backend behind it did. See
[docs/architecture.md](../docs/architecture.md) for how this fits with
`legacy-api` and `new-api` at each stage, and
[docs/migration-log.md](../docs/migration-log.md) for the full history of
`routing.yml` changes.
