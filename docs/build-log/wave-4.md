# Wave 4 — Design system + pages (the SPA)

**Status: complete, verified live in the containerized stack.** Packages P7a + P7b, built inline
(no sub-agent). `apps/web` did not exist before this wave; it does now, and nginx serves it.

## What exists now

```
apps/web/
  index.html                    no RUM tag, no font preload (deliberate — see below)
  vite.config.ts                dev proxy /api + /images -> localhost:8080
  tailwind.config.js            one accent ramp, Inter, max-w-page 1280px
  public/fonts/inter-latin-var.woff2   self-hosted, 47KB
  src/
    main.tsx  index.css
    app/       providers.tsx routes.tsx Layout.tsx Header.tsx Footer.tsx
               NotFoundPage.tsx RouteFallback.tsx
    components/ui/  Badge Breadcrumbs Button Card Input Modal Pagination Price
                    ProductCard(+ProductGrid) QuantityStepper Rating Skeleton States
                    + index.ts barrel
    features/  home/ catalog/ product/ search/ cart/ checkout/ auth/ account/
    lib/       apiClient.ts session.ts format.ts hooks.ts rum.ts
```

Every route in plan §6 exists: `/`, `/c/:categorySlug`, `/p/:productSlug`, `/search`, `/cart`,
`/checkout`, `/order/:orderId`, `/login` (+`?next=`), `/account`, `/account/orders`, `*`.

## Structural rules, enforced not just stated

- **All** API access goes through `lib/apiClient.ts` (`x-easyshop-session` from localStorage,
  bearer token when signed in, JSON, one `ApiClientError`). Each feature has its own `api.ts`;
  no component calls `fetch`.
- A feature imports another feature only through its `index.ts` barrel (`useCart`, `useAuth`,
  `useCategories`). Nothing reaches into another feature's internals; everything else shared goes
  through `components/ui` or `lib`.
- Adding a page = one folder under `features/` + one line in `app/routes.tsx`.
- `lib/rum.ts` is the only Dynatrace-aware file: a guarded `window.dtrum.identifyUser(email)` after
  login. No APM SDK, no OpenTelemetry, no analytics dependency.

## LCP decisions (plan §5.3) — what was actually done

1. Product/hero/tile images are the untouched 800×800 PNGs with explicit `width`/`height`, eager +
   `fetchPriority="high"` above the fold, lazy below. CLS stays ~0.
2. Above-the-fold data is fetched, never embedded — `useAsyncData` renders a skeleton first, so the
   XHR sits inside the LCP window on a hard navigation.
3. Self-hosted `@font-face` (Inter, latin subset, variable, `font-display: swap`) referenced from
   `index.css`. **No `<link rel="preload">`** — the font is discovered during CSS parse on purpose.
4. Only `/checkout`, `/order/:id`, `/account`, `/account/orders` are code-split. First-paint routes
   ship in the one 212KB main bundle (67KB gzipped).

## Wave 3 chores, done

1. Deleted `ops/nginx/Dockerfile.placeholder`, `ops/nginx/placeholder/`,
   `docker-compose.placeholder.yml`, the `build-placeholder`/`up-placeholder` Makefile targets, and
   every comment pointing at them.
2. `npm run build -w @easyshop/web` emits `apps/web/dist/index.html` — the previously unexercised
   web-build stage of `ops/nginx/Dockerfile` now runs for real on every `docker compose build`.
3. Added `COPY apps/web/package.json apps/web/` to all six service Dockerfiles' manifest list.

## One backend fix was required

`GET /api/search` returned catalog-service's `ProductListResult` (`{items,total,page,pageSize}`)
while `@easyshop/shared` — and plan §11's `jq '.results | length'` check — specify
`SearchResponse` (`{results,total,query}`). The BFF declared the right type and passed the wrong
body through. `apps/storefront-api/src/routes/search.ts` now maps catalog's result to the contract.
11 storefront-api tests still pass; all workspace tests pass (79 total, 0 fail).

## Proven, not assumed

Driven with a real Chromium (playwright-core against the cached browser) against the containerized
stack on `localhost:8080`:

- Full journey, **zero console errors, zero page errors**: home → hard-nav `/c/electronics` →
  click into product → add to cart → hard-nav `/p/wireless-headphones` → `/search?q=wool` →
  `/cart` + promo `SAVE10` applied → `/checkout` shipping → payment → review → **order
  `ES-TEJ5M6` placed** → `/login?next=/account/orders` → order history → `/no-such-page` 404 page.
- Deep links survive hard navigation (`try_files` + the SPA both hold up): `/p/<slug>`,
  `/c/<slug>`, `/order/<id>`, `/account/orders` all render standalone.
- **Decline path renders, never blanks**: with `PAYMENT_DECLINE_RATE=1` temporarily forced, the
  review step stays on `/checkout` and shows "Your card was declined. Please try a different
  payment method." (`.env` restored, payment-sim recreated afterwards).
- Mobile viewport 390×844 renders correctly (hamburger nav, stacked grids) — the traffic generator
  uses mobile profiles.
- `curl -sI localhost:8080/fonts/inter-latin-var.woff2` → 200 `font/woff2`, 48256 bytes.
- Bundle: `index.html` 0.82KB, CSS 24.8KB (5.5KB gz), main JS 211.9KB (67KB gz), two lazy chunks.

## Measured here (informational — P9 owns the real numbers)

| Metric | Measured on this Mac | Target |
|---|---|---|
| LCP `/` | 96–152ms | 2–4s |
| LCP `/p/wireless-headphones` | 176–268ms | 2–4s |
| LCP `/c/electronics` | 228–292ms | 2–4s |
| `/api/categories/electronics/products` | p50 130ms, p95 177ms | p50 300–450ms |
| `/api/home` | p50 155ms | — |

Unthrottled localhost on Apple silicon, so these are the floor, not the demo condition. **Both
gaps are P9's:** the XHR gap carried over from Wave 2, and LCP will only land in range under the
traffic generator's network throttling plus tuned latency env values. No `setTimeout` hack was
added to the frontend to fake it, per §5.3.

## Could not prove here

RUM injection (no OneAgent on this Mac) — unchanged from Wave 3. The SPA adds no RUM markup of its
own by design; `dtrum.identifyUser` is a no-op until the tag is injected at the edge.

## Notes

- The Inter woff2 was downloaded from Google's font CDN once and committed; the SPA never talks to
  a third-party host at runtime.
- `useAsyncData` (lib/hooks.ts) aborts in-flight requests on unmount/dep change — no setState-after-
  unmount warnings, which is why the console is clean.
- Verification scripts (playwright-core click-through, LCP probe) were written in the session
  scratchpad, not committed. P8 builds the real generator.

## Next

**Wave 5** — P8 traffic generator (§9), then P9 Dynatrace runbook + the tuning pass that owns
LCP 2–4s, XHR 300–750ms, and the README numbers table.
