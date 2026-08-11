# new-api

The modern replacement system: NestJS + TypeScript, with TypeORM/Prisma over
its own PostgreSQL database (separate from `legacy-api`'s).

This service is not implemented yet — it is built incrementally, entity by
entity, in **Phase 3 (New system e incremental migration)**, following the
contract in [`docs/openapi.yaml`](../docs/openapi.yaml).

## Planned responsibility

Reimplement each endpoint and business rule from `legacy-api`, verified
identical via `contract-tests/` before `migration-gateway` is switched to
route that entity here.
