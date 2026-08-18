# Wave 1 — Scaffold + Catalog data

**Status: complete and verified.** Packages P1 and P2, both run on sonnet, in parallel.

## What exists on disk now

```
package.json            npm workspaces root (apps/*, packages/*), node>=22
tsconfig.base.json      strict, ES2022, module+moduleResolution NodeNext
.env.example            every latency (§5.1) + failure-injection (§5.2) knob, ports, service URLs
Makefile                install build up down logs ps traffic clean
README.md               overview + topology; "Measured performance" section is a P9 placeholder
docker-compose.yml      SKELETON ONLY - easyshop bridge network, services: {}, commented 8-service
                        block. P6 owns the real content.
packages/shared/        @easyshop/shared
packages/catalog-data/  @easyshop/catalog-data (depends on shared)
docs/BUILD-PLAN.md      the authoritative spec, copied into the repo
```

## Contracts other waves depend on

### `@easyshop/shared`
- **`src/types.ts`** — 24 exported types. `Product` and `Category` are exactly as specified in
  BUILD-PLAN §4. Also: `CartLine`, `Cart`, `User`, `AuthSession`, `LoginRequest/Response`,
  `SessionResponse`, `Address`, `PaymentDetails`, `Order`, `OrderSummary`, `OrderStatus`,
  `ApiError`, `ProductSort`, `ProductListQuery/Result`, `ProductSearchQuery`,
  `AddCartItemRequest`, `UpdateCartItemRequest`, `ApplyPromoRequest`,
  `CheckoutValidateRequest/Response`, `CheckoutSubmitRequest/Response`, `HomeResponse`,
  `ProductDetailResponse`, `SearchResponse`.
  **Services must import these, not redefine them.**
- **`src/latency.ts`** — `normalDelay(mean, stdDev, min, max)` (Box-Muller, clamped),
  `sleep(ms)`, `LatencyConfig`, `latencyFromEnv(prefix, defaults)` reading
  `${prefix}_MEAN|_STDDEV|_MIN|_MAX`, `latencyMiddleware(cfg)`.
  Usage: `latencyMiddleware(latencyFromEnv("LAT_CATALOG_LIST", { mean:90, stdDev:30, min:40, max:220 }))`
- **`src/logger.ts`** — `createLogger(service)` -> `{info,warn,error}`, one JSON line per call.
- **`src/http.ts`** — `serviceFetch<T>(url, opts)` throwing typed `ServiceError`, 30s
  AbortController timeout; `propagateHeaders(req)` forwarding `x-easyshop-session`,
  `traceparent`, `tracestate`, and any `x-dynatrace*`.
  **Every service-to-service call must go through this.** Trace stitching depends on it.

### `@easyshop/catalog-data`
Exports `products` (50), `categories` (5), and helpers:
`getProductBySlug`, `getProductById`, `getProductsByCategory`, `getCategoryBySlug`,
`getFeatured()` (8), `getNewArrivals()` (8), `getBestSellers()` (8), `getRelated(slug, limit=4)`,
`validateCatalog()`.

Categories: `electronics`, `apparel`, `home-kitchen`, `sports-outdoors`, `books` — 10 each.
Out of stock (exactly 3): `wireless-mouse`, `womens-wool-coat`, `memory-foam-pillow`.
`compareAtPrice` set on 12 products.
Images: 50 full-size uncompressed PNGs in `packages/catalog-data/images/`.
**Do not compress or resize them** — their weight is what produces the target 2-4s LCP.

Merchandising rails are curated and non-overlapping so the home page looks varied:
- featured: noise-cancelling-earbuds, aluminum-laptop-stand, cotton-crew-t-shirt,
  packable-rain-jacket, glass-food-storage-set, knitted-throw-blanket, non-slip-yoga-mat,
  roads-less-traveled
- new arrivals: smart-home-hub, running-leggings, merino-wool-socks-3-pack, electric-kettle,
  cycling-helmet, 4-person-camping-tent, beyond-the-event-horizon, the-family-table
- best sellers: computed from highest reviewCount

## Verification actually run

```
npm install                                  93 packages, 0 vulnerabilities
npm run build --workspaces --if-present      clean
npm test -w @easyshop/shared                 2 pass / 0 fail (distribution + clamp bounds)
npm test -w @easyshop/catalog-data          11 pass / 0 fail
ls packages/catalog-data/images/*.png | wc -l   50
```

Data spot-check: 10 per category confirmed; 3 out-of-stock confirmed; **0 duplicate
descriptions** across 50 products; description length 449-881 chars (avg 596);
`getRelated("wireless-headphones")` returns 4 sensible same-category items;
a "wool" search matches 3 products.

## Deviations from the plan — accepted

1. **npm workspaces, not pnpm.** pnpm is not installed on this machine. One less dependency on
   the deploy VM too. No `pnpm-workspace.yaml` exists; the root `package.json` `workspaces`
   array is the source of truth.
2. **Node 22, not Node 20**, for container bases. 20 is near EOL. Still glibc
   (`node:22-bookworm-slim`) — **never alpine**, musl breaks OneAgent's Node module.
3. **`normalDelay` clamps rather than resamples.** Pins out-of-range samples to min/max instead
   of redrawing. Bounds sit ~2.5 sigma out so the mass piled at the edges is negligible, and
   clamping guarantees the min/max contract. Fine as-is.
4. **`packages/shared` is CommonJS** (`"type": "commonjs"` + `module: NodeNext`), so
   `import.meta.url` is illegal there — `catalog-data` uses `__dirname` with an upward directory
   search in `validateCatalog()` so the image-existence check works from both `dist/` and
   `dist-test/`. Node services are CJS and unaffected. `apps/web` is ESM/Vite but only ever
   imports **types** from shared, which is resolution-agnostic — it gets its data over HTTP.

## Usage

| | tokens | tool calls | wall |
|---|---|---|---|
| P1 scaffold+shared | 59,243 | 28 | 3m 18s |
| P2 catalog-data | 96,522 | 36 | 9m 04s |
| **wave total** | **155,765** | 64 | ~9m (parallel) |

Orchestration overhead (planning, verification, this log): roughly 25k on top.

## Next

**Wave 2 — three agents in parallel, all sonnet.** All three depend only on Wave 1, and write to
disjoint directories, so there is no ordering constraint between them.

- **P3** `apps/catalog-service` (:3001) + `apps/auth-service` (:3002)
- **P4** `apps/cart-service` (:3003) + `apps/checkout-service` (:3004) + `apps/payment-sim` (:3005)
- **P5** `apps/storefront-api` (:3000) — the BFF

Specs: BUILD-PLAN §7 for routes, §5.1 for per-route latency budgets, §5.2 for failure injection.
Every service: Express, TypeScript strict, `GET /health` with **no** artificial delay,
JSON logs via `createLogger`, `PORT` from env, graceful SIGTERM, cross-service calls only
through `serviceFetch`/`propagateHeaders`.
