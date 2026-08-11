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

*Added when `migration-gateway` is implemented.*

## State 3 — Mixed routing (Phase 3)

*Added once at least one entity is migrated to `new-api` while another is
still on `legacy-api` - captured at the most interesting point of the
migration, not at its start or end.*

## State 4 — New system only (Phase 4)

*Added at cutover, once `routing.yml` sends 100% of traffic to `new-api`
and `legacy-api` moves behind the `legacy` Docker Compose profile.*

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
