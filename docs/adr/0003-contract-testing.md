# ADR-0003: Contract testing strategy

## Status

Accepted

## Context

By the time `Customer` was ready to migrate, this project needed a way to
answer one question with evidence, not review: does `new-api` behave the
same as `legacy-api` for this entity? "Behaves the same" has to cover
status codes, response shapes, and error bodies - not just the happy
path - since `migration-gateway` forwards whatever either backend answers
verbatim (ADR-0002), so any divergence becomes visible to real clients the
moment `routing.yml` changes.

Written after completing the Customer migration, with what that migration
actually taught rather than what seemed reasonable in the abstract before
trying it.

## Decision

`contract-tests/` (TypeScript + Jest) runs the same case set against
`legacy-api` and `new-api` **directly** - never through
`migration-gateway`, since the whole point is to validate `new-api` is
safe to route to *before* that decision is made - and checks two
different things per case, deliberately:

1. **Schema conformance**: each response validates against the relevant
   schema in `docs/openapi.yaml` (via Ajv). This catches a response that's
   wrong in isolation, on either system, independent of the other.
2. **Cross-system equivalence**: the two systems' responses are deep-equal
   to each other, after normalizing out database-assigned id fields
   (`id`, `productId`, `customerId` - see `contract-tests/src/compare.ts`).
   This catches the case schema validation alone would miss: both
   responses being individually well-formed but *different* - e.g. a
   validation error existing on both systems but under a different error
   code.

An entity is only safe to switch in `routing.yml` once its contract test
file is green against both real running systems - not against mocks or
stubs of either. `contract-tests` has no doubles for `legacy-api` or
`new-api`; running it means `docker compose up`-ing both first.

## What the Customer migration actually taught

The schema-conformance check alone would **not** have caught the real bug
this phase hit: `new-api`'s field-error codes for validation failures
(`isEmail`, `isNotEmpty`, `min` - class-validator's default constraint
names) didn't match `legacy-api`'s (`email.invalid`, `nullable`,
`min.notmet` - Grails/GORM's constraint-derived codes). Both shapes were
independently valid `ValidationError` schema instances; only the
cross-system equivalence check caught that they disagreed. This is the
concrete justification for doing both checks rather than either alone -
written down here because it wasn't obvious until it actually happened.

## Consequences

**Positive:**
- A failing contract test is a hard gate on migrating an entity, not a
  suggestion - `routing.yml` is only changed in the commit *after* the
  corresponding contract test file is committed and green.
- Bugs like the validation-code mismatch above get caught by an automated
  suite before a routing change, not by a client noticing inconsistent
  error codes after one.
- The two checks are individually informative when something fails:
  schema conformance failing points at one system in isolation;
  equivalence failing (with both schemas valid) points at a genuine
  behavioral divergence between them.

**Negative / accepted trade-offs:**
- Requires both real systems running to execute at all - no fast,
  isolated unit-test-style feedback loop for contract tests themselves.
  Accepted because the entire value of this suite is exercising the real
  integration, not a mocked approximation of it; see legacy-api's and
  new-api's own test suites for the fast, isolated feedback loop.
- id-field normalization (`compare.ts`) is a hand-maintained allowlist of
  field names, not a generic solution - it would need extending if a
  future entity introduced a differently-named id-shaped field. Judged an
  acceptable manual step given how rarely new id fields get introduced
  compared to how often contract tests run.

## Alternatives considered

- **Generate tests from `docs/openapi.yaml` automatically** (e.g. via a
  tool like Schemathesis or Dredd), rather than hand-writing cases per
  entity. Rejected for this project's scope: hand-written cases can encode
  the specific business rules that matter (stock limits, SHIPPED-order
  cancellation) directly as named test cases, which is more legible in a
  study project than configuring a generator to produce them, even though
  a generator would give broader input-space coverage in a larger real
  system.
- **Schema conformance only**, comparing each system to the contract but
  not to each other. Rejected - directly disproven by what actually
  happened: the validation-code bug would have shipped past this check
  silently, since both systems' bodies were independently schema-valid.
- **Snapshot testing** (record legacy-api's responses once, replay as
  fixtures against new-api). Rejected: fixtures drift silently from
  legacy-api's actual current behavior the moment legacy-api's code
  changes without the fixtures being regenerated, whereas hitting both
  systems live means the comparison is always against what legacy-api
  *actually does right now*.

## Risks and contingencies

- **Risk:** contract tests pass against the specific cases written, but
  legacy-api and new-api diverge on a case nobody thought to write.
  **Mitigation if discovered post-migration:** the same rollback path as
  any other regression - see ADR-0002's rollback strategy - plus adding
  the missed case to the relevant `*.contract.spec.ts` file so it's
  covered before that entity is ever re-migrated.
- **Risk:** `contract-tests` becomes stale relative to `docs/openapi.yaml`
  (a schema changes but the corresponding spec file isn't updated).
  **Mitigation:** schema-conformance checks fail loudly (Ajv reports
  exactly which field is wrong) the moment a response and the schema
  disagree, so this surfaces as a test failure rather than silent drift -
  the risk is only in an *uncovered* new field, not a changed existing one.
