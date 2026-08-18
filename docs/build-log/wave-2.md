# Wave 2 — Backend services

**Status: complete and verified end-to-end.** Packages P3, P4, P5 — three sonnet agents in parallel.

## What exists on disk now

```
apps/catalog-service/    :3001  @easyshop/catalog-service
apps/auth-service/       :3002  @easyshop/auth-service
apps/cart-service/       :3003  @easyshop/cart-service
apps/checkout-service/   :3004  @easyshop/checkout-service
apps/payment-sim/        :3005  @easyshop/payment-sim
apps/storefront-api/     :3000  @easyshop/storefront-api   (the BFF, only service the browser talks to)
```

All Express + TypeScript strict, in-memory, `GET /health` with no artificial latency,
JSON logs, graceful SIGTERM, latency via `latencyMiddleware`/`latencyFromEnv`.

## Route contracts (frozen — waves 3+ depend on these)

**catalog-service** — `GET /categories`, `GET /categories/:slug`,
`GET /categories/:slug/products`, `GET /products/:slug`, **`POST /products/batch {ids} -> Product[]`
(bare array, NOT wrapped)**, `GET /related/:slug?limit`, `GET /search?q=`, `GET /merchandising`.
Search relevance weights name(4) > tags(2) > shortDescription(1).
`sort` = relevance|price-asc|price-desc|rating|newest; bad query values silently fall back to
defaults rather than erroring. **`newest` sorts by product id descending** — `Product` has no
timestamp field. Independent of P2's curated `newArrivals` rail.

**auth-service** — `POST /login` -> `AuthSession` | **401**; `POST /logout` -> 204;
`GET /session` -> **always 200**, `{authenticated:true,user}` or `{authenticated:false}`.
Never 401 — the SPA calls it on every page load and a 401 storm would pollute the demo's error rate.
Six demo users, password `easyshop` (`AUTH_DEMO_PASSWORD`):
`ava.chen@`, `marcus.webb@`, `priya.patel@`, `liam.oconnor@`, `sofia.torres@`, `noah.kim@example.com`.
Token = 32 hex chars. Sessions LRU-capped at `SESSION_LRU_MAX` (5000).

**cart-service** — `GET /cart`, `POST /cart/items`, `PATCH|DELETE /cart/items/:productId`,
`POST /cart/promo`, `DELETE /cart`. Imports `@easyshop/catalog-data` **in-process** for prices —
deliberately a leaf, makes no HTTP calls. Missing `x-easyshop-session` -> 400.
Out-of-stock -> 409. Bad promo -> 422. qty bounds 1..10 -> 422.

**payment-sim** — `POST /authorize`. Order of evaluation: `PAYMENT_ERROR_RATE` -> 500,
then `PAYMENT_DECLINE_RATE` -> 402, else 200 `{authorized,transactionId:"tx_<24hex>"}`.
`PAYMENT_SLOW_RATE` adds an independent extra 1500-3000ms regardless of outcome.

**checkout-service** — `POST /validate` (address presence + Luhn + expiry; returns 200 with
`valid:false`, not an error status — it is form validation), `POST /submit`, `GET /orders`,
`GET /orders/:id`. Order ids `ES-XXXXXX`.

**storefront-api (BFF)** — everything under `/api`, per BUILD-PLAN §7.
`/api/home` = `Promise.all` over catalog `/merchandising` + `/categories`.
`/api/products/:slug` = `Promise.all` over `/products/:slug` + `/related/:slug?limit=4`.

## Two structural properties that matter for the demo

1. **Single propagation chokepoint.** Every BFF downstream call goes through `callService()` in
   `apps/storefront-api/src/lib/downstream.ts`, which *always* applies `propagateHeaders(req)`.
   No future route can forget to forward `traceparent` / `x-dynatrace*`. Trace stitching cannot
   silently rot as routes are added.
2. **Status passthrough is intact across both hops.** payment-sim 402 -> checkout-service ->
   BFF -> browser as **402**, verified live (not just stubbed). 401/404/503 likewise. Connection
   refused / timeout -> 502 `upstream_unavailable`. Nothing collapses to 500.

## Totals formula (identical in cart-service and checkout-service)
```
subtotal = Σ(unitPrice × quantity)
discount = promoCode === "SAVE10" ? round(subtotal × 0.10) : 0
shipping = lines.length === 0 ? 0
         : (subtotal >= FREE_SHIPPING_THRESHOLD || promoCode === "FREESHIP") ? 0
         : FLAT_SHIPPING_CENTS
tax      = round(TAX_RATE × (subtotal - discount))
total    = subtotal - discount + shipping + tax
```
Env: `CART_TAX_RATE` 0.0875, `CART_FREE_SHIPPING_THRESHOLD_CENTS` 7500, `CART_FLAT_SHIPPING_CENTS` 599.

## Integration bug found and fixed during verification

**catalog-service returned a bare `Product[]` from `POST /products/batch`; checkout-service
expected `{products: Product[]}`.** Concurrent agents could not see each other's code, and
checkout's own test stubs encoded the same wrong assumption — so all 79 unit tests passed while
**every checkout submit would have thrown on `.products.map` and returned 500.** Fixed
checkout-service and its stubs to the bare-array shape.

Lesson for later waves: stubbed tests agree with themselves. Always boot the real processes and
drive one full flow before declaring a wave done.

Also reconciled `.env.example`'s `SESSION_MAP_MAX` -> `SESSION_LRU_MAX`, which is what all three
stateful services actually read.

## Verification actually run

```
npm run build --workspaces          clean
full test sweep                     79 pass / 0 fail across 8 workspaces
  shared 2 · catalog-data 11 · catalog-service 17 · auth-service 8
  cart-service 15 · payment-sim 5 · checkout-service 10 · storefront-api 11
```

Live six-process integration run (real `node dist/index.js`, no stubs):
- all six `/health` endpoints up
- `/api/home` -> 8 featured / 8 new / 8 bestsellers / 5 categories
- `/api/products/wireless-headphones` -> product + 4 sensible related items
- login 200 with token; wrong password 401
- add 2× ele-001 -> subtotal 25800, tax 2258, total 28058; `SAVE10` -> discount 2580, total 25252
- **checkout submit -> 200, order `ES-0A3BX2`**, order history reflects it
- **decline path: 402 propagated to the browser, cart preserved, no order created**

## KNOWN GAP — P9 must fix this

**Measured XHR latency is below target.** Localhost, no network:

| endpoint | p50 | p95 |
|---|---|---|
| `/api/home` | 127ms | 176ms |
| `/api/categories/:slug/products` | 130ms | 176ms |
| `/api/products/:slug` | 116ms | 158ms |
| `/api/search?q=wool` | 205ms | 284ms |
| `/api/auth/session` | 78ms | 105ms |
| `/api/checkout/submit` | ~670ms | — |

**Target is 300-750ms.** BUILD-PLAN §5.1 assumed BFF time ≈ "sum/max of its fan-out", but
`/api/home` and `/api/products/:slug` fan out **in parallel**, so they cost
`max(leaf) + overhead` ≈ 115ms rather than the sum. The parallelism is correct and deliberate
(it shows as concurrent spans in Dynatrace) — the budget was simply wrong.

Only `/api/checkout/submit` is in range, because its chain is genuinely sequential.

Everything is env-driven, so this is a `.env` change with **no rebuild**. Starting proposal for
P9 — do not apply blind, tune against real browser timings with the traffic generator's network
throttling in the loop, which adds RTT on top of these numbers:
- raise `LAT_BFF_OVERHEAD` mean 25 -> ~120 (stdDev ~40, min 40, max 260), and/or
- raise the catalog leaf means ~2x (`LAT_CATALOG_LIST` 90 -> ~180, `LAT_CATALOG_DETAIL` 70 -> ~150).

Prefer raising BFF overhead: it lifts every route uniformly and keeps the leaf services fast
enough that the service-flow diagram still shows the BFF as the busy tier.

## Usage

| | tokens | tool calls | wall |
|---|---|---|---|
| P3 catalog + auth | 91,900 | 39 | 4m 52s |
| P4 cart + checkout + payment | 138,323 | 61 | 9m 36s |
| P5 storefront-api BFF | 109,944 | 64 | 6m 26s |
| **wave total** | **340,167** | 164 | ~10m (parallel) |

Orchestration + integration debugging + this log: roughly 35k on top.
Running project total: ~555k.

## Next

**Wave 3 — P6, nginx + docker-compose.** Single agent, **opus** (the Dynatrace gotchas here are
silent-failure traps). See BUILD-PLAN §8.

Critical requirements, all of which fail silently if wrong:
- `FROM nginx:1.27` — **Debian, never alpine.** OneAgent's nginx module does not work on musl,
  and RUM auto-injection just quietly never happens.
- `/index.html` served `Cache-Control: no-store` — OneAgent can only inject RUM into HTML it
  actually serves; a cached index.html means no RUM at all.
- `try_files $uri $uri/ /index.html` — the traffic generator hard-navigates straight to
  `/p/<slug>` and `/c/<slug>`, so deep links must survive.
- `/images/` with `Cache-Control: public, max-age=300` (short on purpose, keeps LCP samples in range).
- `proxy_pass` to storefront-api preserving `traceparent` / `x-dynatrace*`;
  `underscores_in_headers on;` defensively.
- `proxy_read_timeout 30s` so payment-sim's 1.5-3s slow tail is never cut off.
- Compose: all 7 services, healthchecks on `/health`, `depends_on`, shared `easyshop` bridge
  network, restart policies, node:22-bookworm-slim bases (**not alpine**).
