# groovy — API Migration Lab

[![CI](https://github.com/samuelaure/groovy/actions/workflows/ci.yml/badge.svg)](https://github.com/samuelaure/groovy/actions/workflows/ci.yml)

```mermaid
flowchart LR
    subgraph "Target state (Phase 4)"
        client[Client] --> gw[migration-gateway]
        gw --> new[new-api · NestJS]
        new --> newdb[(new-db)]
        legacy[legacy-api · Grails]:::dormant -.-> legacydb[(legacy-db)]:::dormant
    end
    classDef dormant stroke-dasharray: 4 3
```

*(Current status: **Phase 2 — Migration Gateway**. `migration-gateway` now
fronts all traffic, still routing 100% of it to `legacy-api` (0% migrated);
the diagram above shows where the project is headed. See
[Exploring the migration, phase by phase](#exploring-the-migration-phase-by-phase).)*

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

This currently starts `legacy-api`, `legacy-db`, `migration-gateway` and
`new-db`. Talk to the system through the gateway at
`http://localhost:8082/api/...` — see
[migration-gateway/README.md](migration-gateway/README.md#trying-it-manually)
for example requests. `legacy-api` also stays reachable directly on
`http://localhost:8081/api/...`, deliberately, so its responses can be
compared side by side with the gateway's — see
[legacy-api/README.md](legacy-api/README.md#trying-it-manually). As each
remaining service is implemented, this section is updated so the command
always reflects what actually runs by default at that point in the
history — see the phase-by-phase guide below for how to see earlier or
later states.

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

To bring the legacy system up on demand at any point in the history
(including after cutover, once it moves behind the profile):

```bash
docker compose --profile legacy up legacy-api
```

## Repository map

| Path | Service | Status |
|------|---------|--------|
| [`legacy-api/`](legacy-api/README.md) | Groovy + Grails legacy backend | **Done (Phase 1)** |
| [`migration-gateway/`](migration-gateway/README.md) | Groovy + Spring Boot Strangler proxy | **Done (Phase 2)** |
| [`new-api/`](new-api/README.md) | NestJS + TypeScript replacement | Phase 3 |
| [`contract-tests/`](contract-tests/README.md) | Legacy-vs-new contract test suite | Phase 3 |
| [`docs/openapi.yaml`](docs/openapi.yaml) | Authoritative API contract | Phase 0 (skeleton) |

## Architecture

High-level diagrams for each state of the system (legacy-only, gateway
introduced, mixed routing, new-only) live in
[docs/architecture.md](docs/architecture.md). Legacy-only and
gateway-introduced are in place as of Phases 1-2; the rest are added as
each phase reaches them.

## Migration status

The chronological log of what was migrated, when, why, and what rollback
contingency was considered for each step lives in
[docs/migration-log.md](docs/migration-log.md), started in Phase 3.

## Architecture decisions

Every relevant architecture decision — monorepo, the Strangler pattern,
contract testing strategy, and any decisions made along the way — is
recorded as an ADR in [docs/adr/](docs/adr/), each with its risks and
contingencies:

- [0001 — Monorepo](docs/adr/0001-monorepo.md)
- [0002 — Strangler pattern](docs/adr/0002-strangler-pattern.md)
- 0003 — Contract testing (Phase 3)

## Benchmarks & retrospective

- [docs/benchmarks.md](docs/benchmarks.md) — legacy vs. new latency/throughput comparison (Phase 3)
- [docs/retrospective.md](docs/retrospective.md) — honest closing reflection (Phase 4)
- [docs/realism-gap.md](docs/realism-gap.md) — what real-migration problems this exercise doesn't have, and how they'd be handled if it did

## License

[MIT](LICENSE)
