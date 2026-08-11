# contract-tests

Runs the same case set against `legacy-api` and `new-api` **directly**
(never through `migration-gateway`), asserting both:

1. each response conforms to the relevant schema in
   [`docs/openapi.yaml`](../docs/openapi.yaml) (via Ajv), and
2. both systems produce equivalent responses to each other for the same
   request - status code, error shape/codes, and every business field
   equal, with database-assigned id fields (`id`, `productId`,
   `customerId`) normalized out of the comparison first, since each
   system owns an independent database (see
   [docs/architecture.md](../docs/architecture.md)) and their id
   sequences diverge from the first record onward.

An entity is only safe to cut over in `migration-gateway`'s
`routing.yml` once its contract test suite passes green - see
[docs/adr/0003-contract-testing.md](../docs/adr/0003-contract-testing.md)
and [docs/migration-log.md](../docs/migration-log.md).

## Running it

Requires both systems up and reachable - from the repo root:

```bash
docker compose up -d legacy-db legacy-api new-db new-api
```

Then:

```bash
# from contract-tests/
npm install
npm test
```

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `LEGACY_API_URL` | `http://localhost:8081` | Where legacy-api is reachable |
| `NEW_API_URL` | `http://localhost:8083` | Where new-api is reachable |

## How a spec is structured

Each `specs/*.contract.spec.ts` file is one entity. A typical case:

```ts
const responses = await Promise.all(
  SYSTEMS.map((system) => api.post(system, '/api/customers', body)),
);
for (const response of responses) {
  expect(response.status).toBe(201);
  assertMatchesSchema('Customer', response.data);
}
expect(normalizeIds(responses[0].data)).toEqual(normalizeIds(responses[1].data));
```

Tests run with `--runInBand` (see `package.json`) rather than in parallel:
specs assert on shared, stateful side effects (stock decrementing, unique
email/sku constraints), so isolating call order per file matters more than
wall-clock speed here.

## What's covered so far

- `customer.contract.spec.ts` - full CRUD-minus-delete, validation errors
  (invalid email, blank name, duplicate email), 404.

`product.contract.spec.ts` and `order.contract.spec.ts` are added as
those entities are migrated (Phase 3), in the same commit that implements
each entity in `new-api`.
