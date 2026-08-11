# ADR-0002: Strangler Fig pattern via a dedicated routing gateway

## Status

Accepted

## Context

`legacy-api` (Phase 1) needs to be replaced by `new-api` (Phase 3) without
a big-bang cutover: the whole point of this project is to practice
migrating a system the way it's actually done in production, one endpoint
at a time, with a way back if something goes wrong.

That requires something to sit between clients and the two backends that
can send each request to the right one *without the client knowing or
caring* which system currently owns it. Doing this inside `legacy-api` or
`new-api` themselves (e.g. `new-api` proxying to `legacy-api` for
unmigrated entities) would tangle each system's own code with a routing
concern that's really about the *migration*, not about either system's
actual responsibility.

## Decision

Introduce `migration-gateway`, a dedicated, minimal Strangler Fig proxy:

- Every client request goes through it as of this phase.
- For each request it reads the target resource (`customers`, `products`,
  `orders`) from the URL, looks up which backend currently owns that
  resource in [`config/routing.yml`](../../migration-gateway/config/routing.yml),
  and forwards the request there unchanged - method, headers, body, query
  string all preserved - then returns the backend's response exactly as
  received (status, headers, body).
- Routing is **per resource**, not all-or-nothing: `Customer` can be
  migrated while `Order` still lives on `legacy-api`, which is what makes
  incremental migration possible at all.
- The gateway carries no business logic and no domain model. It is not
  allowed to inspect or reshape a payload beyond what's needed to route it
  (see `ProxyController` in `migration-gateway/`) - the moment it starts
  making decisions based on payload content, it stops being a dumb pipe
  and becomes a second place business rules can drift out of sync.
- Implemented in Groovy on Spring Boot, consistent with this project's
  goal of practicing Groovy across services, not just in `legacy-api`.

## Consequences

**Positive:**
- Migrating an entity is a two-step, low-risk change: implement it in
  `new-api` and prove it with contract tests (Phase 3), *then* flip one
  line in `routing.yml` - implementing and activating are deliberately
  separate decisions (see `docs/migration-log.md` from Phase 3 and the
  commit convention in the root README).
- Rolling back an entity is symmetric and just as cheap - see §Rollback
  strategy below.
- Clients never see the migration happen. The contract they talk to
  (`docs/openapi.yaml`) doesn't change; only what answers it does.

**Negative / accepted trade-offs:**
- One more service to run, deploy, and monitor - not free, but the
  alternative (routing logic embedded in `new-api` or `legacy-api`) would
  cost more in coupling than this costs in operational surface, especially
  at this project's scale.
- An extra network hop on every request. Not addressed here beyond noting
  it - see the Phase 3 benchmark (`docs/benchmarks.md`) for whether it's
  actually noticeable at this project's scale.
- The gateway is a single point of failure for the whole system while it
  exists. Acceptable for a study project with a single instance and no
  uptime commitment; a real deployment would need at least two replicas
  behind a load balancer before this stopped being acceptable.

## Alternatives considered

- **Routing logic inside `new-api`** (proxy to `legacy-api` for anything
  not yet migrated). Rejected: couples `new-api` to the legacy system it's
  supposed to be replacing, and that coupling would have to be ripped out
  again at cutover instead of just deleting/retiring one clearly-scoped
  service.
- **Node/Express gateway** instead of Groovy/Spring Boot. Genuinely
  competitive on effort - a reverse proxy is arguably a more natural fit
  for Node - but rejected here because reinforcing Groovy in a second,
  differently-shaped service (a thin Spring Boot app, vs. Grails'
  convention-heavy structure in `legacy-api`) is itself a learning goal of
  this project. Noted here as the option to reach for if a real deadline
  ever made velocity matter more than practicing the language.
- **A general-purpose API gateway** (e.g. Spring Cloud Gateway, Kong,
  nginx with Lua). Rejected as disproportionate: those tools solve
  problems (rate limiting, auth federation, canary weighting) this project
  doesn't have. A ~150-line hand-written proxy is easier to fully
  understand and to explain in a review than someone else's gateway
  framework configured just enough to do one thing.

## Rollback strategy

This is the concrete answer to "what would we do if a migrated entity
turned out to be broken in production" - written down even though, in this
project, it's never actually exercised (see `docs/realism-gap.md` and
`docs/retrospective.md`).

**How to roll back one entity:**
1. Edit `migration-gateway/config/routing.yml`, change that entity's
   target back to `legacy`.
2. `docker compose up -d migration-gateway` (or redeploy the gateway, in a
   real environment) to pick up the change - routing.yml is loaded once at
   startup by design (see `RoutingTable`), not hot-reloaded, so a restart
   is required and expected.
3. Commit the change on its own
   (`chore(migration-gateway): route <entity> traffic back to legacy-api`),
   with the reason in the message and in `docs/migration-log.md`.

That's the entire mechanism - no code change, no redeploy of `new-api` or
`legacy-api`, no data migration, because §7.5 of the project spec commits
to never splitting reads and writes for the same entity across both
systems mid-migration. `legacy-api`'s database was never stopped from
receiving that entity's writes in this project's timeline (it's simply not
receiving them while `new-api` owns the entity), so rolling back is a
routing decision only, not a data-recovery operation - **as long as the
rollback happens before `legacy-api` is decommissioned at cutover
(Phase 4)**. After that point, rolling back would additionally require
restoring `legacy-api`'s database to a consistent state from before
cutover, which is a materially bigger operation this project does not
attempt to plan for, since by Phase 4 the migration is considered
complete and validated.

**What would motivate a rollback, in a real system with monitoring**
(this project has no production traffic or monitoring, so these are the
signals that would matter if it did):
- A spike in 5xx responses or request latency for the migrated entity's
  endpoints on `new-api`, relative to its own baseline or to
  `legacy-api`'s historical numbers for the same endpoints.
- Contract-test-shaped discrepancies showing up live: `new-api` returning
  a different shape, status code, or computed value than `legacy-api`
  would have for the same request - meaning something the Phase 3 contract
  tests didn't catch.
- Data discrepancies surfaced by reconciliation between `legacy-api`'s and
  `new-api`'s databases for the migrated entity (see the dual-write /
  backfill / reconciliation discussion in §13.1 of the project's founding
  spec for how this would be approached if this project had real
  historical data to migrate).

## Risks and contingencies

- **Risk:** the gateway itself becomes a bottleneck or single point of
  failure.
  **Mitigation if it becomes a problem:** the gateway is stateless by
  design (routing.yml aside, which is identical across instances), so it
  scales horizontally behind a load balancer with no code change - noted
  here, not implemented, since a single instance is sufficient for this
  project's scale (§2, out of scope: alta disponibilidad).
- **Risk:** `routing.yml` drifts from what's actually deployed (e.g. a
  restart is forgotten after editing the file).
  **Mitigation:** the file is bind-mounted from the same repo checkout
  that's deployed, and every route change is its own commit with a clear
  message, so `git log -- migration-gateway/config/routing.yml` is always
  an accurate history of intent; a missed restart would show up
  immediately as the gateway still hitting the old backend, observable via
  the same side-by-side comparison used to verify this phase's DoD.
- **Contingency if the Strangler approach itself turns out wrong:** because
  the gateway is the only thing that knows about both backends, removing
  it later (e.g. if the team decided a big-bang cutover was actually
  preferable) is a one-service change - point clients at `new-api`
  directly and retire the gateway - rather than a redesign touching
  `legacy-api` or `new-api`.
