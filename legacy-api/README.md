# legacy-api

Legacy system being replaced by this migration: a Groovy + Grails backend
using GORM over PostgreSQL, with Spock as the test framework.

This service is not implemented yet — it lands in **Phase 1 (Legacy
system)**. See the [root README](../README.md#exploring-the-migration-phase-by-phase)
for how to check out that phase once it exists.

## Planned responsibility

Owns the catalog/inventory domain (`Product`, `Customer`, `Order`,
`OrderItem`) and the business rules described in the root README, exactly as
they existed before the migration started.
