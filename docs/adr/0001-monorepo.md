# ADR-0001: Monorepo for legacy, gateway, and new system

## Status

Accepted

## Context

This project migrates a legacy API to a new one using the Strangler Fig
pattern. That pattern requires the gateway, the legacy system, and the new
system to evolve in lockstep: every time an entity is migrated, the
gateway's routing config and the new system's code change together, and
that change is only meaningful as a single coherent unit.

Splitting `legacy-api`, `migration-gateway`, and `new-api` into separate
repositories would break that atomicity. A single logical migration step
(e.g. "migrate Customer") would have to be expressed as coordinated commits
and PRs across three repos, with no real benefit at this project's size —
there are no independent teams, release cadences, or ownership boundaries
that would justify the extra coordination cost.

## Decision

The whole project lives in a single repository, with one top-level folder
per service (`legacy-api/`, `migration-gateway/`, `new-api/`) plus shared
`docs/` (including the authoritative `docs/openapi.yaml` contract) and
`contract-tests/`. A single root `docker-compose.yml` orchestrates all
services and their databases.

Each migration step (implement in `new-api`, prove it with contract tests,
flip `routing.yml`) is committed as a small set of atomic, related commits
in this one repo, and can be tagged as a single coherent unit — see §12 of
the project's Conventional Commits and tagging convention.

## Consequences

**Positive:**
- A single commit history, PR, and tag can represent a full migration step
  across gateway config and application code.
- One `docker compose up` boots the whole system; no cross-repo version
  pinning to keep services compatible.
- The shared OpenAPI contract and contract tests have one obvious home
  that both `legacy-api` and `new-api` can be checked against.

**Negative / accepted trade-offs:**
- CI jobs for unrelated services (e.g. `legacy-api` and `new-api`) run from
  the same repo and need path-based scoping to stay fast as the project
  grows — acceptable here given the project's small size.
- A monorepo doesn't scale indefinitely to independent teams with
  different release cadences; that's a real limitation in general, just
  not one this project's scope runs into.

## Alternatives considered

- **Three separate repositories** (one per service), coordinated via a
  shared OpenAPI contract published as a versioned artifact. Rejected: adds
  cross-repo coordination overhead (version pinning, coordinated PRs) with
  no corresponding benefit for a single-developer study project, and makes
  it harder to review a migration step as one unit of change.
- **Two repositories** (legacy+gateway vs. new), splitting along the
  "old vs. new" boundary instead of by service. Rejected for the same
  reason as above, plus it awkwardly splits the gateway (which must know
  about both systems) from neither side cleanly.

## Risks and contingencies

- **Risk:** as more services and CI jobs are added, pipeline runtime grows
  even for changes scoped to a single service.
  **Mitigation if it becomes a problem:** scope CI jobs by changed path
  (already itemized per service in `.github/workflows/ci.yml` from Phase 1
  onward), rather than splitting the repository.
- **Risk:** a monorepo could tempt tighter coupling between services than
  the Strangler pattern should allow (e.g. `new-api` importing code
  directly from `legacy-api`).
  **Mitigation:** services only communicate over HTTP through
  `migration-gateway`, never via shared code or a shared database — this is
  enforced by convention and reviewed, not by tooling, given the project's
  scale.
- **Contingency if this decision turns out wrong:** the folder-per-service
  layout used here is close to the layout each service would need to be
  extracted into its own repository (each already has its own Dockerfile,
  README, and dependency manifest), so splitting later — if the project
  ever grew a reason to — would mostly be a `git filter-repo` / history
  extraction exercise rather than a redesign.
