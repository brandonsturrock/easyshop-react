# EasyShop build log

Wave-by-wave record of the build. **Read this first after a session clear** — it is the
resume point. Each wave file states what exists on disk, what the contracts are, and what
the next wave must do.

## Read order for a fresh session
1. This file (current state + next action).
2. `docs/BUILD-PLAN.md` — the full authoritative spec. Section 10 has the work-package list.
3. The most recent `wave-N.md` below.

## Status

| Wave | Packages | State |
|---|---|---|
| 1 | P1 scaffold+shared, P2 catalog-data | **complete** — [wave-1.md](wave-1.md) |
| 2 | P3 catalog+auth, P4 cart+checkout+payment, P5 BFF | **complete** — [wave-2.md](wave-2.md) |
| 3 | P6 nginx + compose | **complete** — [wave-3.md](wave-3.md) |
| 4 | P7a design system, P7b pages | **complete** — [wave-4.md](wave-4.md) |
| 5 | P8 traffic generator, P9 Dynatrace tune | next |

## Wave summaries
- [Wave 1 — Scaffold + Catalog data](wave-1.md) — npm workspace, `@easyshop/shared` contract, 50-product catalog.
- [Wave 2 — Backend services](wave-2.md) — six services, 79 tests, live checkout verified. **Carries a known gap: XHR latency is ~120-200ms vs the 300-750ms target — P9 must retune.**
- [Wave 3 — nginx edge + compose](wave-3.md) — `docker compose up -d` runs the whole stack healthy; RUM/trace preconditions proven.
- [Wave 4 — SPA](wave-4.md) — `apps/web` (design system + all 11 routes), placeholder edge files deleted, full browser journey verified with zero console errors. **Carries both perf gaps: measured LCP ~0.1-0.3s and XHR ~130-180ms on localhost, vs 2-4s / 300-750ms targets — P9 owns the tuning.**

## Standing decisions not in the plan file
- **npm workspaces**, not pnpm (pnpm absent on this machine; one less dep on the VM).
- Container base **node:22-bookworm-slim** — glibc, not alpine. Alpine/musl breaks OneAgent.
- Repo is git-initialized; baseline commit `chore: init easyshop repo`.
