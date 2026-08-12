# new-api

The replacement system: NestJS + TypeScript, using Prisma over its own
PostgreSQL database (`new-db` - separate from `legacy-api`'s `legacy-db`,
see [docs/architecture.md](../docs/architecture.md#a-design-decision-that-applies-to-every-state-from-phase-2-onward)
for why). It reimplements each endpoint and business rule from
`legacy-api`, one entity at a time, checked against it by
[contract-tests](../contract-tests/README.md) before
[migration-gateway](../migration-gateway/README.md) was switched to route
each entity here (see [docs/migration-log.md](../docs/migration-log.md)).

**Status: all three entities (`Customer`, `Product`, `Order`) implemented
and receiving 100% of traffic as of Phase 3.**

## Running it standalone

Requires Node 22+.

```bash
# from new-api/
npm install
npx prisma generate
npx prisma migrate deploy   # or `migrate dev` locally, applies migrations
npm run start
```

By default this connects to PostgreSQL on `localhost:5434` (see `.env`,
which is gitignored - copy the connection string from
`docker-compose.yml`'s `new-db` service). Start that first:

```bash
# from the repo root
docker compose up -d new-db
```

Or run the whole thing via Docker Compose from the repo root:

```bash
docker compose up new-db new-api
```

### Configuration

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | Prisma connection string for `new-db` |
| `PORT` | HTTP port (default `3000`) |

## Running the tests

```bash
npm run test:e2e
```

End-to-end specs (`test/*.e2e-spec.ts`) boot the real Nest application
with Jest + Supertest against a real Postgres instance (truncated between
tests), covering the same happy paths and business rules as legacy-api's
Spock specs: stock checks on order confirmation, refusing to cancel a
SHIPPED order, validation and not-found error shapes, and the 409 on
deleting a product still referenced by an order.

There's no separate unit-test layer here (unlike legacy-api's
DataTest-mocked unit specs) - e2e-first is the idiomatic default for a
NestJS service this size, and every code path here is already reachable
through the API. Both approaches are testing the same thing; this project
uses whichever is more natural per stack rather than forcing one style
across languages.

## Trying it manually

With the service running (`docker compose up new-db new-api` from the
repo root, port `8083`), or through `migration-gateway` (port `8082`,
once you've `docker compose up`'d that too):

```bash
curl -X POST http://localhost:8083/api/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com"}'

curl -X POST http://localhost:8083/api/products \
  -H 'Content-Type: application/json' \
  -d '{"name":"Widget","sku":"WID-1","price":9.99,"stock":5}'

curl -X POST http://localhost:8083/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerId":1,"items":[{"productId":1,"quantity":3}]}'

curl -X POST http://localhost:8083/api/orders/1/confirm
```

## Responsibility within the system

Receives 100% of traffic as of Phase 3's completion. As of Phase 4's
cutover, `legacy-api` sits behind Docker Compose's `legacy` profile,
switched off by default and kept solely for reference and rollback (see
the root `docker-compose.yml`) - nothing about that changes what this
service does or how it's reached.

## Notable implementation decisions

- **Response bodies are shaped by hand** (`toCustomerResponse`,
  `toProductResponse`, `toOrderResponse`), not returned as raw Prisma
  models, so the wire format matches `docs/openapi.yaml` exactly,
  including `Decimal` fields being coerced to plain JSON numbers
  (Prisma's `Decimal` serializes to a string by default, which
  legacy-api's response bodies never do).
- **A global `ValidationPipe`** (`src/main.ts`) is configured to produce
  legacy-api's exact error shape and field-error codes
  (`src/common/validation-error-codes.ts` maps class-validator's
  constraint keys to Grails/GORM's constraint-derived codes, e.g.
  `isEmail` -> `email.invalid`) so the same contract test assertions work
  against both systems - a real mismatch this mapping fixes, found by the
  Customer contract tests before `routing.yml` ever pointed at this
  service.
- **`OrderService.confirmOrder`'s stock decrement runs inside a Prisma
  `$transaction`**, mirroring legacy-api's `@Transactional` service - all
  items succeed or none do.
- **Prisma error codes are translated at the service layer**
  (`P2002` unique constraint -> 422, `P2003` FK violation -> 409) rather
  than left to surface as raw 500s, matching legacy-api's equivalent
  fixes from Phase 1.
