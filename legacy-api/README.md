# legacy-api

The legacy system this project migrates away from: a Groovy + Grails
(Apache Grails 7, REST API profile) backend using GORM/Hibernate over
PostgreSQL, tested with Spock. It owns the catalog/inventory domain
(`Product`, `Customer`, `Order`, `OrderItem`) and implements the endpoints
and business rules described in [`docs/openapi.yaml`](../docs/openapi.yaml).

## Running it standalone

Requires JDK 17. The Gradle wrapper is committed, so no local Gradle
install is needed.

```bash
# from legacy-api/
./gradlew bootRun
```

By default this connects to PostgreSQL on `localhost:5433` (see
`grails-app/conf/application.yml`), matching the `legacy-db` service in the
root `docker-compose.yml`. Start that first:

```bash
# from the repo root
docker compose up -d legacy-db
```

Or run the whole thing (API + its database) via Docker Compose from the
repo root:

```bash
docker compose up legacy-db legacy-api
```

The API is then reachable at `http://localhost:8081/api/...` (mapped from
the container's internal port 8080).

### Configuration

The datasource is driven by environment variables (see
`grails-app/conf/application.yml`), all defaulted for local/Docker use:

| Variable | Default | Meaning |
|---|---|---|
| `LEGACY_DB_HOST` | `localhost` | Postgres host |
| `LEGACY_DB_PORT` | `5433` | Postgres port |
| `LEGACY_DB_NAME` | `legacy` | Database name |
| `LEGACY_DB_USER` | `legacy` | Database user |
| `LEGACY_DB_PASSWORD` | `legacy` | Database password |

The `test` Grails environment overrides all of this with an in-memory H2
database instead, so tests never depend on a live Postgres instance.

## Running the tests

```bash
./gradlew test            # Spock unit specs: domain constraints, OrderService business rules
./gradlew integrationTest # full-stack HTTP specs: boots the app on a random port, hits it with java.net.http.HttpClient
./gradlew check           # both
```

## Trying it manually

With the service running (`docker compose up legacy-db legacy-api` from the
repo root):

```bash
# create a customer
curl -X POST http://localhost:8081/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'

# create a product
curl -X POST http://localhost:8081/api/products \
  -H 'Content-Type: application/json' \
  -d '{"name":"Widget","sku":"WID-1","price":9.99,"stock":5}'

# place an order (use the ids returned above)
curl -X POST http://localhost:8081/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"items":[{"productId":1,"quantity":3}]}'

# confirm it - decrements stock, or 409s if stock is insufficient
curl -X POST http://localhost:8081/api/orders/1/confirm
```

## Responsibility within the system

This service is the one actually serving traffic through Phases 1-3. The
[migration-gateway](../migration-gateway/README.md) forwards every request
here until an entity's contract tests pass against
[new-api](../new-api/README.md) and its `routing.yml` entry is switched
over (see [docs/migration-log.md](../docs/migration-log.md)). It is not
touched again after that beyond staying available for reference and
rollback, until Phase 4 moves it behind the `legacy` Docker Compose profile.

## Notable implementation decisions

- **Business rules live in `@Transactional` services**
  (`OrderService`, `ProductService`, `CustomerService`), not in
  controllers or the domain classes themselves - this is what
  `new-api` has to reproduce for the contract tests (Phase 3) to pass.
- **Controllers render hand-built JSON maps**, not GORM's default
  marshalling, so the wire format matches `docs/openapi.yaml` exactly
  instead of leaking persistence details (e.g. Hibernate proxies,
  `version` columns).
- **`OrderService.confirmOrder`** rejects the whole order if *any* item
  exceeds available stock (no partial confirmation), and decrements stock
  for every item in the same transaction as the status change.
- **`OrderService.cancelOrder`** refuses to cancel a `SHIPPED` order.
- Every domain identifier used from a JSON request body is passed through
  GORM's `Class.get(id)` finder rather than dynamic finders, and every
  write goes through a service method rather than `domain.save()` directly
  in a controller - a plain controller action has no open Hibernate
  transaction to flush a save against, which is exactly the bug this
  project hit and fixed while building this service (see the
  `fix(legacy-api)` commit in this phase's history).
