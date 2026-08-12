# Migration log

Chronological record of what was migrated, when, why, and what would be
done if it went wrong - written as the project's own study material, not
just a compliance artifact. Each entry corresponds to one
`chore(migration-gateway): route <entity> traffic to new-api` commit; read
alongside `git log --graph --oneline --all` to see exactly where each step
sits in the branch/merge history.

## Customer (Phase 3)

**What:** Implemented `Customer`'s three endpoints (`GET /api/customers`,
`GET /api/customers/:id`, `POST /api/customers`) in `new-api`, proved them
equivalent to `legacy-api` with
[`contract-tests/specs/customer.contract.spec.ts`](../contract-tests/specs/customer.contract.spec.ts),
then flipped `customers` from `legacy` to `new` in
`migration-gateway/config/routing.yml`.

**Why first:** Simplest entity in the domain - no relationships to other
entities, no business rules beyond field validation and uniqueness. Lowest
risk possible first cutover, which is the point of doing it first (per
§5/§8 of the project's founding plan): prove the whole mechanism
(implement → contract-test → route → verify) works end to end on the
easiest case before trusting it with anything that has real business
logic riding on it.

**What the contract tests actually caught:** `new-api`'s validation error
codes didn't match `legacy-api`'s out of the box - class-validator's
default constraint keys (`isNotEmpty`, `isEmail`, `min`) differ from
Grails/GORM's constraint-derived codes (`nullable`, `email.invalid`,
`min.notmet`). Fixed in `new-api/src/common/validation-error-codes.ts`
*before* the routing change, exactly as intended: a contract mismatch
blocked the cutover instead of shipping silently.

**Verified beyond the contract tests:** manually confirmed via
`docker compose` that a customer created through `migration-gateway`
lands in `new-db`, not `legacy-db`, while `Product`/`Order` traffic
(still routed to `legacy`) is unaffected - i.e. checked the actual
database, not just the HTTP response.

### Contingencia: si esto fallara

If `Customer` on `new-api` showed problems after this cutover (elevated
error rates, latency regression, or data discrepancies - see
[ADR-0002](adr/0002-strangler-pattern.md#rollback-strategy) for the
general signals that would motivate this in a real system with
monitoring):

1. Edit `migration-gateway/config/routing.yml`, set `customers: legacy`.
2. `docker compose up -d migration-gateway` to apply it (routing.yml is
   loaded once at startup, not hot-reloaded).
3. Commit the revert on its own
   (`chore(migration-gateway): route Customer traffic back to legacy-api`),
   with the reason recorded here.

No data migration is needed for this rollback: per §7.5 of the project's
founding plan, `legacy-api`'s database was never receiving `Customer`
writes to begin with once `new-api` took over (all-or-nothing per entity,
never split), so `legacy-db`'s `customer` table is simply stale, not
wrong, and rolling back just means writes resume landing there again.
Any customers created against `new-api` during the time it owned this
entity would need a one-off backfill into `legacy-db` if rolling back
after real usage - not attempted here since this project has no real
traffic, but noted because a real rollback at this point would need it.

## Product (Phase 3)

**What:** Implemented `Product`'s full CRUD
(`GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`) in
`new-api`, proved it equivalent to `legacy-api` with
[`contract-tests/specs/product.contract.spec.ts`](../contract-tests/specs/product.contract.spec.ts),
then flipped `products` from `legacy` to `new` in `routing.yml`.

**What the contract tests deliberately don't cover yet:** "deleting a
product referenced by an order returns 409". That case needs `Order`,
which doesn't exist on `new-api` until its own migration step - see the
comment in `product.contract.spec.ts`. Faking the precondition (writing
an order row directly into `new-db`, bypassing `new-api`'s own API) was
considered and rejected: a contract test has to exercise the real API,
not its database. The case is added to that same spec file once `Order`
lands, below.

**Verified beyond the contract tests:** same database-level check as
`Customer` - confirmed a product created through `migration-gateway`
lands in `new-db`. This run also caught a real operational gap first-hand:
`docker compose up -d migration-gateway` alone did **not** pick up the
`routing.yml` change, because Compose only recreates a container when the
*service definition* changes, not when a bind-mounted file's contents do
- an explicit `docker compose restart migration-gateway` was needed. This
is exactly the operational note already written in
`migration-gateway/README.md` and ADR-0002's rollback strategy
(routing.yml is loaded once at startup, not hot-reloaded); this migration
step is what actually exercised it for the first time.

### Contingencia: si esto fallara

Same mechanism as Customer's rollback: set `products: legacy` in
`migration-gateway/config/routing.yml`, restart the gateway, commit the
revert on its own. No data migration needed for the same reason - see
Customer's entry above, and
[ADR-0002](adr/0002-strangler-pattern.md#rollback-strategy) for the
general signals that would motivate this in a real system with
monitoring.

## Order (Phase 3)

**What:** Implemented `Order`'s endpoints (`GET/POST /api/orders`,
`GET /api/orders/:id`, `POST /:id/confirm`, `POST /:id/cancel`) in
`new-api`, including its business rules - stock check on confirm (no
partial confirmation, atomic decrement via a Prisma `$transaction`) and
refusing to cancel a `SHIPPED` order - implemented to match
`legacy-api`'s `OrderService` exactly. Proved equivalent with
[`contract-tests/specs/order.contract.spec.ts`](../contract-tests/specs/order.contract.spec.ts),
then flipped `orders` from `legacy` to `new` in `routing.yml`. This also
restored `product.contract.spec.ts`'s delete-conflict case, deferred
during Product's migration step because it needed `Order` to exist.

**Why last:** The entity with real cross-entity business logic (stock
checks against `Product`, status-transition rules) - by construction the
riskiest to migrate, so it comes after the mechanism (implement →
contract-test → route → verify) had already been proven twice on simpler
entities.

**Verified beyond the contract tests:** same database-level check as
Customer and Product - an order created and confirmed through
`migration-gateway` lands in `new-db`.

### Contingencia: si esto fallara

Same mechanism as Customer's and Product's rollback: set `orders: legacy`
in `migration-gateway/config/routing.yml`, restart the gateway, commit the
revert on its own. Unlike the other two entities, a rolled-back `Order`
has one extra wrinkle worth naming: any orders confirmed against
`new-api` (with stock already decremented on `new-api`'s `Product` rows)
would need that stock state reconciled back into `legacy-api`'s database
before `legacy-api` could safely resume owning `Order` and `Product`
writes - not attempted here since this project has no real traffic to
force the issue, but it's the concrete shape a real rollback of a
stock-affecting entity would need to handle, beyond the routing change
itself. See [ADR-0002](adr/0002-strangler-pattern.md#rollback-strategy)
for the general signals that would motivate a rollback.

## Summary: migration complete

All three entities are migrated. `routing.yml` sends 100% of traffic to
`new-api`; `legacy-api` kept running (see `docker-compose.yml`) purely as
a reference and rollback path through the rest of Phase 3.

What actually made each step safe wasn't the migration order alone - it
was that every step followed the same mechanism, verified twice
(automated contract tests *and* a manual database-level check that
traffic really moved), and every mismatch the contract tests caught
(the validation-error-code divergence found during Customer's migration)
got fixed *before* the routing change, not after. See
[ADR-0003](adr/0003-contract-testing.md) for what that process actually
taught, and [docs/benchmarks.md](benchmarks.md) for whether the result
was worth it, measured rather than assumed.

## Cutover (Phase 4)

**What:** `legacy-db` and `legacy-api` moved behind the `legacy` Docker
Compose profile - `docker compose up` no longer starts them by default,
simulating the legacy system being switched off in production. Nothing
was deleted: both remain fully runnable on demand
(`docker compose --profile legacy up legacy-db legacy-api`) for as long
as anyone wants to compare against them or dig through their data.

`migration-gateway` was **not** retired, even though it no longer has a
routing decision left to make (`routing.yml` has sent 100% of traffic to
`new-api` since Order's migration). It stays the system's permanent
entry point - see [ADR-0004](adr/0004-keep-gateway-post-cutover.md) for
the full reasoning, alternatives considered, and the contingency for
retiring it later if that judgment call stops making sense.

**This closes the migration.** From `phase-1-legacy-system` to
`phase-4-cutover`, every step - implement, contract-test, route, verify,
document the rollback that was never needed - is preserved in the tagged
git history (see the root README's phase-by-phase table). Closing
reflection on the whole project, including what would be done
differently, lives in
[docs/retrospective.md](retrospective.md), written now, at the actual
close, rather than assembled in hindsight from notes taken earlier.
