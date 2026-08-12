# groovy — API Migration Lab

[![CI](https://github.com/samuelaure/groovy/actions/workflows/ci.yml/badge.svg)](https://github.com/samuelaure/groovy/actions/workflows/ci.yml)

```mermaid
flowchart LR
    client[Client] --> gw[migration-gateway]
    gw --> new[new-api · NestJS]
    new --> newdb[(new-db)]
    legacy[legacy-api · Grails]:::dormant -.-> legacydb[(legacy-db)]:::dormant
    classDef dormant stroke-dasharray: 4 3
```

*(Current status: **Phase 4 complete — cutover done.** `legacy-api`
(dashed above) is switched off by default and only runs on demand, via
`docker compose --profile legacy up`. This is the project's final state -
see [Exploring the migration, phase by phase](#exploring-the-migration-phase-by-phase)
to revisit any earlier one.)*

## What this is

This repository simulates, end to end, the migration of a monolithic legacy
API to a modern architecture — not in one shot, but **incrementally,
endpoint by endpoint**, the way real production migrations actually happen.

Three pieces coexist here: a **legacy API** (Groovy/Grails, the "old"
system), a **migration gateway** (a Strangler Fig proxy that decides, per
endpoint, whether traffic goes to the legacy or the new system), and a
**new API** (NestJS/TypeScript, the replacement being built out until it
fully absorbs the legacy system's functionality).

The goal isn't just to write Groovy or TypeScript — it's to understand *why*
migrations are structured this way, what problem each piece solves, and how
you prove a new system behaves like the one it replaces before turning the
old one off. That reasoning is captured deliberately in this repo's Git
history (branches, `--no-ff` merges, and tags per phase), in a
data-backed legacy-vs-new benchmark, and in an honest reflection on where
this exercise simplifies reality — see [docs/realism-gap.md](docs/realism-gap.md)
and [docs/retrospective.md](docs/retrospective.md) (Phase 4).

## Quick start

```bash
docker compose up
```

This starts `new-db`, `new-api` and `migration-gateway` - the system as
it actually runs in production, post-cutover. Talk to it through the
gateway at `http://localhost:8082/api/...` (also reachable directly on
`new-api`'s own port, `http://localhost:8083/api/...`).

`legacy-api` is not part of the default flow anymore - it's switched off,
the way it would be after a real cutover - but nothing about it was
deleted. Bring it up on demand, alongside everything else, whenever you
want to compare against it or explore its data:

```bash
docker compose --profile legacy up -d
```

This adds `legacy-db` and `legacy-api` (reachable directly on
`http://localhost:8081/api/...`) to the running stack.

## Exploring the migration, phase by phase

This project's Git history is part of the deliverable. Each phase closes
with a `git merge --no-ff` into `main` and an annotated tag, so you can
check out any milestone and see exactly that state of the system:

| Tag | What it marks |
|-----|----------------|
| `phase-0-foundation` | Repo structure, license, and CI skeleton |
| `phase-1-legacy-system` | Legacy API complete, tested, covered by CI |
| `phase-2-migration-gateway` | Gateway routing 100% of traffic to legacy |
| `phase-3-customer-migrated` | `Customer` migrated to new-api |
| `phase-3-product-migrated` | `Product` migrated to new-api |
| `phase-3-migration-complete` | `Order` migrated; 100% of traffic on new-api; benchmark documented |
| `phase-4-cutover` | Legacy archived behind profile; full CI; retrospective written |

```bash
git checkout phase-1-legacy-system   # explore that state in detached HEAD
git log --graph --oneline --all      # see the shape of the migration
```

To bring the legacy system up on demand at any point in the history:

```bash
docker compose --profile legacy up -d legacy-db legacy-api
```

## Repository map

| Path | Service | Status |
|------|---------|--------|
| [`legacy-api/`](legacy-api/README.md) | Groovy + Grails legacy backend | **Done (Phase 1)** |
| [`migration-gateway/`](migration-gateway/README.md) | Groovy + Spring Boot Strangler proxy | **Done (Phase 2)** |
| [`new-api/`](new-api/README.md) | NestJS + TypeScript replacement | **Done (Phase 3)** |
| [`contract-tests/`](contract-tests/README.md) | Legacy-vs-new contract test suite | **Done (Phase 3)** |
| [`docs/openapi.yaml`](docs/openapi.yaml) | Authoritative API contract | **Done (Phase 3)** |

## Architecture

High-level diagrams for all four states of the system (legacy-only,
gateway introduced, mixed routing, new-only/cutover) live in
[docs/architecture.md](docs/architecture.md), one per phase.

## Migration status

The chronological log of what was migrated, when, why, and what rollback
contingency was considered for each step - plus the cutover itself -
lives in [docs/migration-log.md](docs/migration-log.md). All three
entities (`Customer`, `Product`, `Order`) are migrated, and legacy has
been switched off by default since Phase 4.

## Architecture decisions

Every relevant architecture decision — monorepo, the Strangler pattern,
contract testing strategy, and any decisions made along the way — is
recorded as an ADR in [docs/adr/](docs/adr/), each with its risks and
contingencies:

- [0001 — Monorepo](docs/adr/0001-monorepo.md)
- [0002 — Strangler pattern](docs/adr/0002-strangler-pattern.md)
- [0003 — Contract testing](docs/adr/0003-contract-testing.md)
- [0004 — Keep migration-gateway post-cutover](docs/adr/0004-keep-gateway-post-cutover.md)

## Benchmarks & retrospective

- [docs/benchmarks.md](docs/benchmarks.md) — legacy vs. new latency/throughput comparison
- [docs/retrospective.md](docs/retrospective.md) — honest closing reflection, written at the actual close of the project
- [docs/realism-gap.md](docs/realism-gap.md) — what real-migration problems this exercise doesn't have, and how they'd be handled if it did

## License

[MIT](LICENSE)
