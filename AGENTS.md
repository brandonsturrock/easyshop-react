# EasyShop — agent context

**Fresh session? Read in this order before doing anything:**

1. `docs/build-log/README.md` — current state, waves done, what runs next.
2. `docs/BUILD-PLAN.md` — authoritative spec. Work packages are in §10.
3. `docs/build-log/wave-<N>.md` — what the latest wave actually produced.

EasyShop is a Dynatrace demo storefront: React SPA + nginx + Node BFF over five in-memory
services, plus a Playwright traffic generator. Not a production app.

Hard rules: no APM SDK, no OpenTelemetry, no database/ORM/Redis/queue, no pnpm (npm
workspaces), no alpine base images (musl breaks OneAgent), TypeScript strict, no `any` in
exported signatures.

@RTK.md
