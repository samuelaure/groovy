# Architecture

This document tracks the system's architecture as it actually evolves,
phase by phase - each state below is added in the phase that reaches it,
not drawn upfront. See the root [README](../README.md#exploring-the-migration-phase-by-phase)
for how to check out the exact commit behind each state.

## State 1 — Legacy only (Phase 1)

The starting point: a single Groovy/Grails service backed by its own
PostgreSQL database. There is no gateway yet - clients talk to `legacy-api`
directly. This is the baseline every later state is compared against, both
functionally (contract tests, Phase 3) and for performance (benchmarks,
Phase 3).

```mermaid
flowchart LR
    client[Client] --> legacy[legacy-api\nGroovy + Grails]
    legacy --> legacydb[(legacy-db\nPostgreSQL)]
```

`legacy-api` owns the full catalog/inventory domain (`Product`, `Customer`,
`Order`, `OrderItem`) described in [`docs/openapi.yaml`](openapi.yaml), with
its business rules enforced in `@Transactional` services
(`OrderService`, `ProductService`, `CustomerService`) rather than in
controllers - see [legacy-api/README.md](../legacy-api/README.md#notable-implementation-decisions)
for why, including a real bug this phase hit and fixed (writes silently not
persisting when issued from a non-transactional controller action against
Postgres).

## State 2 — Gateway introduced (Phase 2)

`migration-gateway` is now the single entry point. Every request, for
every entity, still ends up at `legacy-api` - `routing.yml` sends 100% of
traffic to `legacy`, i.e. migration is still at 0% - but clients no longer
talk to `legacy-api` directly. This phase's DoD is exactly that this
detour is unobservable: a request through the gateway and the same
request straight to `legacy-api` return identical responses (verified
manually - see `migration-gateway/README.md#trying-it-manually`).

```mermaid
flowchart LR
    client[Client] --> gw[migration-gateway]
    gw -->|"routing.yml: 100% legacy"| legacy[legacy-api\nGroovy + Grails]
    legacy --> legacydb[(legacy-db\nPostgreSQL)]
    gw -.->|not yet used| new[new-api]:::dormant
    classDef dormant stroke-dasharray: 4 3
```

See [ADR-0002](adr/0002-strangler-pattern.md) for why the gateway exists as
its own service instead of routing logic living inside `legacy-api` or
`new-api`, and its rollback strategy.

## State 3 — Mixed routing (Phase 3)

Captured with `Customer` and `Product` migrated to `new-api` and `Order`
still on `legacy-api` - the most interesting point of the migration, where
`migration-gateway` is genuinely splitting traffic by entity and both
backends are simultaneously live in production (per this project's
definition of it). `Order` stays last because it's the entity with real
cross-entity business rules (stock checks against `Product`, status
transitions) - see §5 of the founding plan for the migration-order
reasoning.

```mermaid
flowchart LR
    client[Client] --> gw[migration-gateway]
    gw -->|"customers, products"| new[new-api\nNestJS + Prisma]
    gw -->|"orders"| legacy[legacy-api\nGroovy + Grails]
    new --> newdb[(new-db\nPostgreSQL)]
    legacy --> legacydb[(legacy-db\nPostgreSQL)]
```

Both databases are simultaneously in active use here, each owning
different entities - never the same entity split between them (see the
design decision below). `new-api`'s response shapes and error codes are
verified identical to `legacy-api`'s by
[contract-tests](../contract-tests/README.md) for every migrated entity
before its `routing.yml` entry changes - see
[ADR-0003](adr/0003-contract-testing.md) and
[docs/migration-log.md](migration-log.md).

## State 4 — New system only (Phase 4, cutover)

`legacy-db` and `legacy-api` move behind the `legacy` Docker Compose
profile: `docker compose up` no longer starts them by default, matching a
real cutover where the old system is switched off in production. They
stay fully runnable on demand (`docker compose --profile legacy up
legacy-db legacy-api`) for reference and rollback - nothing is deleted,
only stopped from running unless asked for.

`migration-gateway` is **not** retired - it stays as the system's
permanent entry point rather than being torn down now that routing is no
longer split between two backends. See
[ADR-0004](adr/0004-keep-gateway-post-cutover.md) for the reasoning and
its own contingency if that judgment call turns out wrong later.

```mermaid
flowchart LR
    client[Client] --> gw[migration-gateway]
    gw --> new[new-api\nNestJS + Prisma]
    new --> newdb[(new-db\nPostgreSQL)]
    legacy[legacy-api\nGroovy + Grails]:::dormant -.->|"docker compose --profile legacy up"| legacydb[(legacy-db)]:::dormant
    classDef dormant stroke-dasharray: 4 3
```

This is the state the repository is in by default from this point
forward. Every earlier state above is still fully explorable via its
phase tag (see the root README) - checking out `phase-2-migration-gateway`
and running `docker compose up` reproduces State 2 exactly, because the
compose file and code at that commit are what they were, regardless of
what `main` looks like now.

## A design decision that applies to every state from Phase 2 onward

Once `migration-gateway` exists, it always routes **all** operations for a
given entity (reads and writes alike) to the same system - never split
between legacy and new for the same entity at the same time. Splitting
reads and writes across two systems with two separate databases would mean
a write to `new-api` isn't visible to a read served by `legacy-api` (or
vice versa), which is a data-consistency problem this project sidesteps by
migrating each entity as a single atomic cutover instead. See
[ADR-0002](adr/0002-strangler-pattern.md) (Phase 2) for the full reasoning
and rollback strategy.
