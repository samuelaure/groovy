# migration-gateway

The Strangler Fig routing layer: a thin Groovy + Spring Boot service whose
only job is to decide, per endpoint, whether a request goes to `legacy-api`
or `new-api`, based on `config/routing.yml`.

This service is not implemented yet — it lands in **Phase 2 (Migration
Gateway)**, starting with 100% of traffic routed to `legacy-api`.

## Planned responsibility

Route requests without altering them, support per-endpoint (not all-or-
nothing) routing so different entities can be mid-migration at the same
time, and make rollback of any single entity a one-line config change.
