# EasyShop build log

Wave-by-wave record of the build. **Read this first after a session clear** — it is the
resume point. Each wave file states what exists on disk, what the contracts are, and what
the next wave must do.

## Read order for a fresh session
1. This file (current state + next action).
2. `docs/BUILD-PLAN.md` — the full authoritative spec. Section 10 has the work-package list.
3. The most recent `wave-N.md` below.

## Status

**All planned waves are complete.** What remains is tenant-side: run `ops/dynatrace/README.md` on
the VM, confirm RUM sessions and distributed traces land, and re-run `make measure` there.

| Wave | Packages | State |
|---|---|---|
| 1 | P1 scaffold+shared, P2 catalog-data | **complete** — [wave-1.md](wave-1.md) |
| 2 | P3 catalog+auth, P4 cart+checkout+payment, P5 BFF | **complete** — [wave-2.md](wave-2.md) |
| 3 | P6 nginx + compose | **complete** — [wave-3.md](wave-3.md) |
| 4 | P7a design system, P7b pages | **complete** — [wave-4.md](wave-4.md) |
| 5 | P8 traffic generator, P9 Dynatrace tune | **complete** — [wave-5.md](wave-5.md) |
| 6 | post-plan: demo domain naming | **complete** — [wave-6.md](wave-6.md) |

## Wave summaries
- [Wave 1 — Scaffold + Catalog data](wave-1.md) — npm workspace, `@easyshop/shared` contract, 50-product catalog.
- [Wave 2 — Backend services](wave-2.md) — six services, 79 tests, live checkout verified. Its XHR-latency gap was closed by the wave-5 retune.
- [Wave 3 — nginx edge + compose](wave-3.md) — `docker compose up -d` runs the whole stack healthy; RUM/trace preconditions proven.
- [Wave 4 — SPA](wave-4.md) — `apps/web` (design system + all 11 routes), placeholder edge files deleted, full browser journey verified with zero console errors. Its two perf gaps were closed in wave 5; the LCP one turned out to be a measurement artifact of unthrottled localhost, not a real gap.
- [Wave 6 — Demo domain naming](wave-6.md) — every service answers to `<name>.easyshop.demo` inside the compose network; the edge also listens on :80 so RUM sees `Host: easyshop.demo`.
- [Wave 5 — Traffic generator + tuning](wave-5.md) — `apps/traffic-generator` (8 personas, 6 browser profiles, Poisson + diurnal arrivals), `ops/dynatrace/README.md` runbook, latency retuned to a measured **XHR p50 347ms / LCP p50 2.08s**. Found and fixed a real SPA bug: `crypto.randomUUID` is undefined over plain http, which broke every page outside localhost.

## Standing decisions not in the plan file
- **npm workspaces**, not pnpm (pnpm absent on this machine; one less dep on the VM).
- Container base **node:22-bookworm-slim** — glibc, not alpine. Alpine/musl breaks OneAgent.
- Repo is git-initialized; baseline commit `chore: init easyshop repo`.
