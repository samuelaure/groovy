# ADR-0004: Keep migration-gateway as a thin API gateway after cutover

## Status

Accepted

## Context

Phase 3 finished with `routing.yml` sending 100% of traffic to `new-api` -
`migration-gateway` no longer has any actual *routing decision* left to
make; every resource resolves to the same target. Cutover (§8, Phase 4)
requires a decision the project spec deliberately leaves open: does the
gateway stay as a thin layer, or get retired now that its original job
(splitting traffic between two backends during the migration) is done?

## Decision

Keep `migration-gateway` running as the system's permanent entry point.
Clients keep talking to it exactly as they have since Phase 2; nothing
about the client-facing contract changes at cutover. `legacy-api` moves
behind the `legacy` Docker Compose profile (§7.2) and stops running by
default, but the gateway itself is untouched - still `docker compose up`
by default, still the only thing a client needs to know how to reach.

## Consequences

**Positive:**
- **Zero client-facing change at cutover.** Anything that already talks
  to `migration-gateway`'s URL keeps working, unaware that the backend
  behind it changed from "mostly legacy" to "100% new". This is the same
  property the Strangler pattern has provided since Phase 2, and cutover
  doesn't have to spend it just because the migration finished.
- **The next migration (if one is ever needed) starts from a working
  gateway**, not from scratch. If `new-api` itself needed to be replaced
  or split apart someday, the mechanism proven across three entities in
  Phase 3 is already in place and already trusted.
- **A natural home for cross-cutting concerns** this project doesn't need
  yet but a real system eventually does - auth, rate limiting, request
  logging - without touching `new-api`'s own code. Not implemented here
  (out of scope, §2), but the gateway is the correct place for it *if* it
  ever comes up, which is a real advantage of not retiring it.

**Negative / accepted trade-offs:**
- **An extra network hop with nothing routing-specific left to justify
  it** - every request now proxies to the same single backend, so the
  gateway's per-request value is "none" until/unless a next migration or
  cross-cutting concern materializes. This is the honest cost of this
  decision: it optimizes for a *possible* future need over *today's*
  minimalism.
- One more service to keep running, monitor, and explain to someone
  reading this repo for the first time, for a system that would function
  identically (module the extra hop) if it were pointed directly at
  `new-api`.

## Alternatives considered

- **Retire the gateway entirely**, pointing clients directly at `new-api`.
  Rejected: it would change the client-facing endpoint at exactly the
  moment (cutover) when the whole point of the Strangler pattern is that
  clients *don't* notice anything changed. It also throws away a working,
  tested piece of infrastructure on the bet that no future migration or
  cross-cutting concern will ever need it - a bet this ADR isn't confident
  enough to make for a system with no concrete roadmap either way.
- **Retire it later, on a separate deprecation timeline**, rather than
  deciding now. Rejected as a false deferral: Phase 4 is explicitly the
  point in this project's plan where this decision is meant to be made
  and recorded (§8), and "decide never" is itself a decision - better to
  make it explicitly than let it happen by default.

## Risks and contingencies

- **Risk:** the gateway becomes a bottleneck or unnecessary latency cost
  now that it serves no routing purpose.
  **Mitigation if it becomes a problem:** retiring it later is a
  one-service change, not a redesign - point clients at `new-api`
  directly and remove `migration-gateway` from `docker-compose.yml`. This
  was true even at Phase 2 (see ADR-0002's own contingency section) and
  remains true now; nothing about keeping it today forecloses retiring it
  later if the trade-off stops making sense.
- **Risk:** keeping a service around "just in case" is exactly the kind
  of accumulated infrastructure this project would criticize in a real
  legacy system (see `docs/realism-gap.md`).
  **Mitigation:** the difference here is concrete, not speculative - the
  gateway is a *specific*, small, already-working piece of
  infrastructure with a *specific* stated purpose (stable client-facing
  endpoint + a home for future cross-cutting concerns), not indefinite
  scope creep. If that purpose stops applying, the contingency above is
  cheap to execute.
