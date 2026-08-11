# contract-tests

Tests derived from [`docs/openapi.yaml`](../docs/openapi.yaml) that run the
same case set against both `legacy-api` and `new-api` and compare results,
so an entity is only cut over in `migration-gateway` once its behavior is
proven identical.

These land alongside each entity's migration in **Phase 3**, starting with
`Customer`.
