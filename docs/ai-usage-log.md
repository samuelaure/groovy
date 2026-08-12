# AI Usage Log — API Migration Lab

This document tracks, honestly, where and how AI assistance was used across
the full lifecycle of this project, from the initial idea to the finished
repository. It's written in two parts because two different tools covered
two different phases of the work:

- **Part 1 — Planning** (this section): written from a Claude.ai chat
  session. Covers everything from choosing the project idea to producing
  the founding specification document and the project summary.
- **Part 2 — Implementation**: covers the actual coding phase, from
  scaffolding the three services to closing out the migration, done in
  Claude Code.

## How this maps to my day-to-day usage

Day to day, I use Claude Code fairly often, mostly for scaffolding tests,
migrations, and repetitive CRUD endpoints, which frees up time for the
logic that actually matters (the data model, edge cases). I also use it
for a first pass of code review before opening a PR. It doesn't replace
thinking through architecture myself, but it does cut a lot of the
mechanical work.

The planning phase documented below is heavier on AI involvement than
that usual pattern, and it's worth saying why: designing the founding
document itself was part of the learning exercise, not something I was
trying to move fast through. I used Claude.ai as a sounding board to lay
out options and structure documentation quickly, but the architectural
calls, and the decision to keep pushing the plan further than a first
draft, were mine. The implementation phase (Part 2) ran with more
end-to-end autonomy than my usual day-to-day pattern too, for a
different reason explained there: the point of this project was
practicing how to direct and review that kind of work at a larger scale
than a single scaffolded endpoint, not just producing the repository.

## Part 1 — Planning (Claude.ai)

**Tool:** Claude.ai, chat interface
**Scope:** project ideation through the founding document and the project
summary. No code was written in this phase.

### What it was used for

- Generating a shortlist of project ideas that would let me practice
  Groovy meaningfully within the constraints of the job posting
  (TypeScript + Groovy, AWS, Docker, API migration focus), plus a
  primer on Groovy's history and capabilities so I could choose with
  actual context instead of guessing.
- Drafting and iterating on the founding specification (`SPEC.md`):
  repository structure, phased roadmap, documentation strategy, Git
  workflow conventions, testing strategy.
- Acting as a sounding board on architecture trade-offs, monorepo vs.
  polyrepo, the Strangler Fig pattern, contract testing, rollback
  strategy, benchmarking approach. In each case I evaluated what was
  laid out and made the call myself.
- Producing a one-page project summary and refining its tone and wording
  across a couple of passes.

### Where my own judgment drove the outcome, not the tool

- The monorepo decision came after I asked specifically why it made
  sense given the Strangler pattern, not because it was the default
  suggestion. I wanted the reasoning tied to how the migration actually
  works (gateway and new-api changing together on every step) before
  accepting it.
- The explicit rollback strategy and the "realism gap" documentation
  (a section acknowledging that a legacy system I build myself from
  scratch won't have the mess a real legacy system has, and stating how
  I'd handle that mess if it were there) came from my own observation
  about a weakness in the plan, not from the tool.
- I rejected the idea of a formal `CHANGELOG.md` after weighing whether
  it duplicated information already covered by tags and the migration
  log, and I asked for that reasoning to be documented explicitly so the
  decision wouldn't need to be revisited later.
- The Git workflow (branch per phase, `--no-ff` merges, tags on the
  merge commit) came from a specific question I had about preserving
  branch topology in the history, which I then asked to have formalized
  into the plan with concrete naming conventions.

### Deliverables produced in this phase

- `SPEC.md`, the founding planning document. Private, gitignored, never
  part of the repository's commit history.
- `PROJECT_BRIEF.md`, the one-page project summary.

---

## Part 2 — Implementation (Claude Code)

**Tool:** Claude Code, CLI/agentic coding session
**Scope:** the entire implementation, Phase 0 through Phase 4 — repo
scaffolding, all three services' code, tests, Docker/Compose setup, the
full Git branch/merge/tag workflow, and every document under `docs/`
except this one and `SPEC.md`. Working from `SPEC.md` as the brief, one
phase at a time, confirming scope with me before moving to the next.

### What it was used for

- Scaffolding all three services using their real tooling rather than
  hand-written boilerplate: `grails create-app` for `legacy-api` (Apache
  Grails 7), `nest new` plus Prisma's own generators for `new-api`, and a
  hand-built but minimal Spring Boot project for `migration-gateway`
  (deliberately not scaffolded from a template, since it's a small
  enough service that a template would have added more than it saved).
- Implementing the domain model and business rules (stock checks on
  order confirmation, order status transitions) identically in both
  `legacy-api` and `new-api`, plus the routing logic in
  `migration-gateway`.
- Writing the test suite for each service in the idiom native to its
  stack: Spock specs for `legacy-api`, JUnit 5/Spock for
  `migration-gateway`, Jest/Supertest e2e specs for `new-api`, and a
  custom Jest-based contract-testing harness (schema validation against
  `docs/openapi.yaml` via Ajv, plus direct response comparison between
  the two systems) for `contract-tests`.
- Running everything against real infrastructure at each step, not just
  trusting green tests: building and running the actual Docker images,
  bringing up Postgres containers, and using `curl` plus direct database
  queries to confirm behavior end-to-end (see the bugs below - several
  were only caught this way).
- Executing the full Git workflow from `SPEC.md`: one branch per phase
  (plus one branch per entity inside Phase 3), `--no-ff` merges,
  annotated tags on each merge commit, Conventional Commit messages with
  the atomicity rules `SPEC.md` specified (e.g. a `routing.yml` change is
  always its own commit, never bundled with the feature it activates).
- Writing the ADRs, architecture diagrams, migration log, benchmark, and
  retrospective as each phase's Definition of Done required them,
  keeping every document's stated status in sync with what had actually
  been built at that point rather than writing ahead of the code.

### Where my own judgment drove the outcome, not the tool

- After Phase 0's first merge, I noticed the merge commit had been
  produced with `--allow-unrelated-histories` as a workaround rather
  than a real shared ancestor, which meant the branch topology wasn't
  actually a genuine merge underneath the `--no-ff` flag - a quality bar
  `SPEC.md` cared about specifically. I asked for it to be redone
  properly (rebasing the phase branch onto a true common root, then
  re-merging), which it was, including force-pushing the corrected
  history since the broken version had already been pushed.
- Before starting Phase 4, I asked explicitly whether the documentation
  plan from `SPEC.md` was still on track, rather than assuming it was
  because the phases so far had gone smoothly. That check confirmed
  everything through Phase 3 was in place and correctly scoped what was
  genuinely left for Phase 4 (the closing retrospective, the final
  architecture diagram, the gateway-retirement decision) - a deliberate
  gate before the last phase, not a rubber stamp.
- I made the explicit call on repository visibility (public) when asked,
  and confirmed scope/direction at each phase boundary rather than
  letting the tool assume it should keep going indefinitely on its own
  judgment of what "the project" includes.
- This document itself: I asked for Part 2 to be written to a specific
  standard (matching Part 1's structure and honesty), for the filename
  to be normalized to the same kebab-case convention as the rest of
  `docs/`, and for it to exclude anything about locally-kept planning
  material - a deliberate editorial decision about what belongs in the
  delivered repository's account of itself versus what stays private.

### Where the tool caught real issues, and how that was verified rather than taken on faith

This is the part of my usual answer about AI usage this phase actually
demonstrates: generated code and generated tests were not treated as
correct because they were present, they were treated as correct once
verified against something real. Four concrete cases, in the order they
happened:

1. **Silent write failures in `legacy-api` (Phase 1).** Controllers
   saving directly (no transaction, no explicit flush) looked correct in
   automated tests running against H2, but writes never actually reached
   Postgres when the same code ran in the real Docker container. Caught
   by manually exercising the Dockerized service with `curl` against a
   real Postgres instance, not by the test suite. Fixed by moving all
   writes into `@Transactional` services.
2. **A validation-error-code mismatch between the two systems (Phase
   3).** `new-api`'s default validation library and `legacy-api`'s
   Grails/GORM constraints produced different error codes for the same
   failure (e.g. an invalid email), even though both responses were
   individually well-formed. Caught by the contract tests' cross-system
   equivalence check specifically - proof, not just assertion, that
   comparing the two systems to each other (not only to the schema) was
   worth the extra design complexity documented in ADR-0003.
3. **`migration-gateway`'s own test suite silently broken by an
   unrelated change (Phase 3).** A test assumed `routing.yml` always
   routed everything to the legacy system - true when it was written,
   no longer true once the first entity migrated - and nobody reran that
   service's tests when `routing.yml` changed, since the change happened
   in a different service's migration step. Only surfaced when CI ran
   the full pipeline. Fixed by making the test agnostic to which target
   a resource is actually routed to.
4. **`new-api`'s end-to-end tests racing each other in CI (Phase 3).**
   Passed locally every time because local runs had a serial-execution
   flag added by hand out of habit; the committed npm script didn't have
   it, so CI ran spec files in parallel against a shared database and two
   files' fixtures collided. Only caught because CI runs the exact
   committed command, not whatever variant happens to be run locally.

In every case, the fix was reviewed and the reasoning for it (not just
the diff) was written into the relevant commit message and, where it
mattered for future readers, into `docs/migration-log.md` or the
relevant ADR - so the record isn't only "this was broken, now it isn't"
but "this is why it was wrong, and why the fix is the right one."

### Deliverables produced in this phase

- `legacy-api/`, `migration-gateway/`, `new-api/`, `contract-tests/` -
  all code, tests, and Dockerfiles.
- `docker-compose.yml` and the full CI pipeline (`.github/workflows/ci.yml`).
- `docs/openapi.yaml`, `docs/architecture.md`, `docs/migration-log.md`,
  `docs/benchmarks.md`, `docs/realism-gap.md`, `docs/retrospective.md`,
  and `docs/adr/0001` through `0004`.
- The full Git history: every phase and entity-migration branch, every
  `--no-ff` merge, every annotated tag from `phase-0-foundation` through
  `phase-4-cutover`.
