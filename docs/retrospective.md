# Retrospective

Written now, at the actual close of the project (Phase 4 done), not
assembled from notes taken mid-project - per §13.3 of the founding plan,
deliberately, to avoid the bias of writing it "in the heat of the
moment" partway through.

## What decision, in retrospect, was less optimal than it seemed at the time

**Keeping `migration-gateway` post-cutover (ADR-0004)** is the decision
I'm least certain about, of everything in this project. The reasoning in
the ADR is sound - stable client-facing endpoint, cheap to retire later,
a home for future cross-cutting concerns - but writing it, I noticed I
was partly justifying a piece of infrastructure I'd already built and
didn't want to have wasted, not purely reasoning forward from
requirements. That's a genuinely common bias in real engineering
decisions (sunk cost dressed up as architecture), and I don't think I
fully separated it from the legitimate reasons in the ADR. The ADR is
still the right call *on its stated merits*, but I'd trust it more if
I'd written it before building the gateway rather than after.

**The `hibernate_sequence` id-sharing across all of `legacy-api`'s
domain tables** (discovered while debugging the benchmark, §Phase 3) is
a smaller thing but a real one: I didn't choose this deliberately, GORM's
default id strategy just does it, and it caused two separate debugging
detours (the benchmark's `/api/products/1` returning 404 because the
seeded row's real id was 108, and general confusion reading test output
where ids didn't start where I expected). Nothing broke because of it,
but an explicit per-table sequence strategy, chosen deliberately in
Phase 1 rather than left as the GORM default, would have saved that
time and been more obviously correct for anyone reading the schema.

## What was deliberately simplified, and what that would cost in production

`docs/realism-gap.md` is the primary source for this, written in Phase 1
while the legacy system was fresh rather than reconstructed here from
memory. The two simplifications from that document with the sharpest
real-world cost, thinking about it now with the whole project done:

- **No data migration was ever needed**, because `new-api` started with
  an empty database and both systems ran in parallel with all-new data.
  A real migration almost always has to move *existing* rows - the
  dual-write/backfill/reconciliation problem `docs/architecture.md`
  §7.5 mentions but never had to solve. That's not a small gap; it's
  arguably the single hardest part of most real migrations, and this
  project never touched it.
- **The contract tests compare two systems that were both, in effect,
  designed by the same person in the same sitting.** In a real migration,
  the legacy system's actual behavior is often the *product spec* - it
  encodes business rules nobody wrote down elsewhere, sometimes rules
  nobody currently at the company remembers the reason for. Writing
  `new-api` to match `legacy-api` here was straightforward because I
  wrote `legacy-api` a few weeks earlier and remembered exactly what it
  did. Reverse-engineering that from an unfamiliar, undocumented legacy
  system - the realistic case - is a materially harder problem this
  project never had to face.

## What would be done differently with more time, or with more than one person

- **Write ADR-0004 before building `migration-gateway`'s cutover
  behavior**, per the first section above - decide whether the gateway
  survives cutover *before* investing in it as permanent infrastructure,
  not after.
- **A second pair of eyes on the contract tests specifically.** I wrote
  both `legacy-api` and `new-api`, which means every contract test is,
  in a real sense, me checking my own work against my own other work -
  the closest thing to a blind spot this project has. A real team would
  have someone who didn't write `legacy-api` write the contract tests,
  precisely so an assumption baked into both systems couldn't slip past
  unnoticed. Two CI failures this project hit (the gateway test coupled
  to `routing.yml`'s live state, and `new-api`'s missing `--runInBand`)
  were caught by CI, not by contract tests or by me reading the code -
  that's a real gap in how much the contract tests alone can be trusted
  to catch.
- **Deliberately break something and practice the rollback.** Every
  rollback in `docs/migration-log.md` is written as a contingency that
  was never exercised. With more time, actually flipping one entity back
  to `legacy` mid-project - even artificially, even without a real
  incident - would have tested whether the documented rollback steps are
  actually sufficient, rather than trusting that they are because they
  read as sufficient.

## What was hardest to reason about, beyond the purely technical

Deciding **how much of a real migration's difficulty to simulate** was
the recurring judgment call of this whole project, more than any single
technical decision. Too little, and the exercise teaches the mechanics
(Strangler routing, contract testing, atomic cutover) without any of the
judgment that makes those mechanics matter. Too much, and a solo study
project turns into an exercise in inventing artificial problems to solve
- fake legacy technical debt, fake stakeholders, fake data quality
issues - which teaches performing thoroughness more than practicing it.

The choice this project made - build a genuinely clean legacy system,
then be explicit and specific (`docs/realism-gap.md`) about exactly
where that diverges from a real one and how each gap would actually be
approached - was a deliberate attempt to get the honesty without the
theater. Whether that was the right amount of simulated difficulty is
itself a judgment call I'm not fully sure about even now; what I am sure
of is that leaving it undecided and implicit would have been worse than
making the call and writing down why.
