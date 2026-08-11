# The realism gap

This project has one honest, structural limitation: `legacy-api` was built
from scratch, this phase, by the same person doing the migration - clean,
documented, with tests written alongside the code. A real legacy system is
almost never like that. It usually predates the people migrating it, has
years of undocumented behavior, and comes with problems no amount of care
in a from-scratch rebuild can reproduce.

This document names that gap explicitly instead of pretending it doesn't
exist, and for each problem a real legacy migration runs into but this one
doesn't, says how it would actually be diagnosed and handled if it were
real. It's written now, in Phase 1, while the legacy system is fresh in
mind and the gap is easiest to describe honestly - not retrofitted at the
end to look tidy.

| Problem typical of a real legacy system | Not present here, because... | How it would actually be handled |
|---|---|---|
| Little or no test coverage | `legacy-api`'s Spock specs were written alongside its code this phase | Write characterization tests *before* touching any code, to capture current behavior (bugs included) as a safety net - not to assert what the system *should* do, but what it *does* do |
| Business rules that only exist "in someone's head" | The three rules in §4 of the project spec were the starting point, not something discovered | Interview whoever owns the domain, cross-checked against forensic reading of the actual code and production logs, since institutional memory and code frequently disagree |
| Hidden coupling (other systems reading the same database directly) | `legacy-db` has exactly one client: `legacy-api` itself | Audit every real consumer of the database before touching its schema; introduce an API layer where direct DB access used to be, one consumer at a time |
| An API contract that was never formalized | [`docs/openapi.yaml`](openapi.yaml) was written before the first endpoint was implemented | Derive an OpenAPI spec from observed behavior of the running system, then validate it with real consumers before relying on it for migration |
| Inconsistent data quality (nulls, duplicates, mixed formats) | The database starts empty and every row goes through GORM's validation from day one | Treat data audit and cleanup as an explicit, visible step of the migration - never assume incoming data is already clean |
| No visibility into which endpoints are actually used in production | There is no production traffic yet - every endpoint here matters equally by construction | Instrument the legacy system with real usage metrics before deciding migration order, instead of guessing from the code alone |

## Why this matters for how the rest of this project should be read

Every phase after this one - the migration order, the contract tests, the
benchmark, the retrospective - should be read with this table in mind. The
*mechanics* practiced here (Strangler routing, contract testing, atomic
per-entity cutover) transfer directly to a real migration. The *conditions*
this project migrates under are easier than a real one, which is exactly
why data-backed decisions (the benchmark) and written-down contingencies
(rollback strategy, migration log) matter here too, even in a low-stakes
exercise: the discipline is the point, not the difficulty of this
particular legacy system.
