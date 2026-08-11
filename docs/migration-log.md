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

*Recorded when `Product` is migrated.*

## Order (Phase 3)

*Recorded when `Order` is migrated - this closes the migration; see the
summary added here once all three entities are done.*
