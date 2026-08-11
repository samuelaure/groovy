# Benchmarks: legacy-api vs. new-api

A data-backed answer to "was migrating worth it?", measured after Phase 3
(100% of traffic on `new-api`) rather than assumed at the start.

## Methodology

- **Tool:** [autocannon](https://github.com/mcollina/autocannon) (Node,
  matches this project's `new-api`/`contract-tests` toolchain - no extra
  language/runtime needed just for benchmarking).
- **Environment:** both systems and both databases running as local
  Docker containers on a single development machine, alongside an IDE,
  browser, and other normal background load - **not** an isolated
  benchmarking environment. See Limitations below.
- **Load profile:** 10 concurrent connections, 10 seconds per run, one
  run per endpoint per system. No warm-up period excluded from results.
- **Endpoints measured** (chosen to represent the three shapes of request
  this API handles):
  - `GET /api/products` - list read (returns every row)
  - `GET /api/products/:id` - single-row read
  - `POST /api/customers` - write, each request with a unique email so
    every request actually inserts a row rather than hitting the
    duplicate-email 422 path (an earlier run with a static request body
    accidentally benchmarked *validation-rejection* throughput instead of
    write throughput - worth naming so the methodology mistake and its
    fix are both on record, not just the final numbers)
- Each system was seeded with one product before the GET benchmarks; the
  legacy database's GORM-managed id sequence is shared across all domain
  tables (see `legacy-api`'s domain model), so the seeded row's actual id
  was looked up per system rather than assumed to be `1`.

## Results

| Endpoint | System | Requests/sec (avg) | Latency avg (ms) | Latency p99 (ms) |
|---|---|--:|--:|--:|
| `GET /api/products` | legacy-api | 837.5 | 47.6 | 106 |
| `GET /api/products` | new-api | 688.8 | 14.0 | 32 |
| `GET /api/products/:id` | legacy-api | 2096.5 | 53.0 | 121 |
| `GET /api/products/:id` | new-api | 634.9 | 15.3 | 32 |
| `POST /api/customers` | legacy-api | 681.6 | 52.4 | 109 |
| `POST /api/customers` | new-api | 767.4 | 12.5 | 31 |

## What this actually shows

- **Latency is consistently and substantially lower on `new-api`** across
  every endpoint measured - roughly 3-4x lower average latency, and a
  similarly wide margin at p99. This is the clearest, most consistent
  signal in this data.
- **Throughput (requests/sec) is a mixed picture, not a clean win for
  either system** - `new-api` is ahead on the write endpoint, `legacy-api`
  is ahead on both read endpoints (single-row reads especially). At only
  10 concurrent connections this metric is more sensitive to per-run
  noise than latency is; it should not be read as "legacy-api scales
  better," only as "at this specific low concurrency, on this specific
  machine, legacy-api completed more requests in the window."
- Both systems occasionally reported low counts of connection-level
  `errors` (autocannon's term for socket resets/timeouts, distinct from
  HTTP error status codes - all HTTP responses in every run were 2xx) -
  single digits to a few dozen out of thousands of requests per run, more
  frequently on `legacy-api`. Plausibly JVM warm-up/GC pauses under load
  vs. Node's more predictable per-request overhead, but this environment
  (shared machine, no isolation) can't distinguish that from ordinary
  local resource contention - noted, not claimed as a finding.

## Limitations (read before trusting these numbers for anything real)

- **Single machine, not an isolated benchmarking environment.** Both
  systems' containers, both databases, and everything else running on
  the same laptop (IDE, browser, this very benchmark's own Node process)
  compete for the same CPU and I/O. A real benchmark would run on
  dedicated hardware or isolated cloud instances, one system at a time.
- **Small sample: one 10-second run per endpoint per system.** No repeat
  runs, no statistical confidence interval, no discarded warm-up period.
  A rigorous benchmark would run each case multiple times and report
  variance, not a single point estimate.
- **Low concurrency (10 connections).** Says little about how either
  system behaves under realistic production load or how they compare at
  higher concurrency - the relative ordering of two systems is not
  guaranteed to hold as load scales, especially between a threaded JVM
  server and Node's single-threaded event loop.
- **Tiny dataset.** One seeded product, no representative data volume.
  `legacy-api`'s GORM/Hibernate query plans and `new-api`'s Prisma query
  plans are both being measured against a near-empty table, which favors
  neither system's real-world indexing/query behavior over the other's.
- **No JVM warm-up isolation.** `legacy-api` runs on the JVM, which is
  well known to get faster after JIT warm-up; this benchmark's 10-second
  window includes cold-start cost that a production deployment wouldn't
  pay per-request.

## Conclusion

The honest reading of this data: **new-api is not obviously faster in
raw throughput at this scale**, but **it is consistently, substantially
lower-latency**, which is the metric that most directly affects a real
user's experience of a single request. That's a meaningful data point in
favor of the migration, but not, on its own, a rigorous performance
justification - the limitations above are real gaps that a production
migration decision would need to close (dedicated benchmarking
infrastructure, realistic data volume, sustained load, warm JVM) before
leaning on throughput/latency as the primary argument for migrating. In
this project, the primary argument was never performance in the first
place - it was replacing a legacy stack with one the team can maintain
going forward; this benchmark exists to check that the switch is not
also a regression, and by that bar, it isn't.
