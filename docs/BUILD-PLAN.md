# EasyShop — Dynatrace Demo Storefront

**Build plan for Codex sub-agents.** Read the whole document before starting your work package.

---

## 1. Context

Dynatrace needs a demo e-commerce application, "EasyShop", to populate a demo tenant with realistic
observability data: RUM sessions, Core Web Vitals, distributed traces, service flow, and a small,
controlled amount of failure.

It is **not** a production application. No real users, no real money, no real accounts. Analysts will
occasionally browse it by hand, so it must look and feel like a genuine retail site. All meaningful
load comes from a dedicated traffic-generation service that drives real browsers through realistic
user journeys.

**Outcome:** a modular, containerized storefront that a Dynatrace OneAgent picks up with zero manual
instrumentation, producing believable performance numbers (LCP 2–4s, XHR 300–750ms) and a multi-tier
service flow.

### Non-goals
- Databases, persistence, real payments, real auth, PCI/GDPR concerns.
- Production-grade security (no rate limiting, no CSRF, no secret management beyond env vars).
- Hard performance optimization. Slow-but-not-broken is the target.

---

## 2. Decisions already made (do not relitigate)

| Decision | Choice |
|---|---|
| Deploy target | Docker Compose on a **Linux VM**, OneAgent installed on the **host** (full-stack) |
| Frontend | **Vite + React 18 + TypeScript**, `react-router-dom` with `BrowserRouter` — **no hash router** |
| Styling | **Tailwind CSS** |
| Edge | **nginx** serves the SPA bundle + images and injects RUM; proxies `/api/*` |
| API tier | **Node 22 + Express (TypeScript)** BFF named `storefront-api` |
| Downstream | `catalog-service`, `auth-service`, `cart-service`, `checkout-service`, `payment-sim` |
| State | **In-memory only.** No DB. Process restart wipes carts/sessions — acceptable. |
| RUM | **OneAgent auto-injection via the nginx module** |
| Navigation | True SPA routing; the traffic generator mixes hard (document) and soft (route) navigations |
| Traffic gen | Separate container, **Playwright**, real browser engines, spoofed UAs, throttled network |

### Topology

```
                      browser (real, from traffic-generator)
                          |
                     nginx  :8080          <- serves SPA + product images, RUM auto-injection
                          |  /api/*
                   storefront-api  :3000   <- Node BFF, aggregates, traced tier
                    |     |     |     |
         catalog :3001  auth :3002  cart :3003  checkout :3004
                                                     |
                                              payment-sim :3005   <- slow + occasionally fails
```

Every hop is plain HTTP/JSON so OneAgent stitches the distributed trace automatically.

---

## 3. Repository layout

```
easyshop/
  docker-compose.yml
  .env.example
  README.md
  Makefile                        # up / down / logs / seed / traffic
  packages/
    shared/                       # TS types + latency helper, consumed by all Node services
      src/types.ts
      src/latency.ts
      src/logger.ts
      src/http.ts                 # fetch wrapper w/ header propagation
    catalog-data/                 # single source of truth for products & categories
      src/products.ts
      src/categories.ts
      images/                     # the 50 PNGs, copied in
  apps/
    web/                          # Vite + React SPA
    storefront-api/               # Node BFF
    catalog-service/
    auth-service/
    cart-service/
    checkout-service/
    payment-sim/
    traffic-generator/            # Playwright
  ops/
    nginx/nginx.conf
    nginx/Dockerfile
    dynatrace/README.md           # OneAgent + RUM app setup runbook
```

Use a **npm workspace** (`workspaces` field in root package.json). Root `package.json` `workspaces` array covers `apps/*` and `packages/*`.
Every Node app builds with `tsc` to `dist/` and runs `node dist/index.js` — plain Node, no bundler,
no ESM loader hooks, no `ts-node` in production images. **This matters:** OneAgent's Node.js module
instruments a normal `node` process cleanly; exotic runtimes (Bun, Deno, SWC register hooks) are the
most common cause of failed auto-instrumentation. Do not introduce them.

---

## 4. Product catalog

Source images: `~/Downloads/ecommerce-product-images/` — 50 PNGs, 800×800, 0.4–1.1 MB each.
Copy them into `packages/catalog-data/images/`; **keep them as PNG at full size**. Their weight is
what naturally produces a 2–4s LCP on a throttled connection. Do not compress or convert to WebP.

Five categories, ten products each. The slug is the image filename minus `.png`.

**electronics** — wireless-headphones, noise-cancelling-earbuds, bluetooth-speaker, smart-watch,
mechanical-keyboard, wireless-mouse, usb-c-hub, aluminum-laptop-stand, portable-charger-20000mah,
smart-home-hub

**apparel** — cotton-crew-t-shirt, wool-blend-sweater, mens-denim-jacket, womens-wool-coat,
packable-rain-jacket, slim-fit-chinos, genuine-leather-belt, classic-baseball-cap,
merino-wool-socks-3-pack, running-leggings

**home-kitchen** — stainless-steel-cookware-set, ceramic-dinner-set-16-piece, glass-food-storage-set,
bamboo-cutting-board-set, electric-kettle, hepa-air-purifier, cotton-bath-towel-set,
knitted-throw-blanket, memory-foam-pillow, scented-soy-candle

**sports-outdoors** — lightweight-running-shoes, non-slip-yoga-mat, adjustable-dumbbell-set,
resistance-bands-set, high-density-foam-roller, speed-jump-rope, graphite-tennis-racket,
cycling-helmet, insulated-water-bottle, 4-person-camping-tent

**books** — the-shattered-crown, beyond-the-event-horizon, the-silent-witness, fields-of-quiet,
roads-less-traveled, a-life-in-letters, the-littlest-star, the-family-table, the-growth-playbook,
better-every-day

Product record shape (`packages/shared/src/types.ts`):

```ts
export interface Product {
  id: string;            // stable, e.g. "ele-001"
  slug: string;          // image basename
  name: string;          // Title Case from slug, hand-polished
  categoryId: string;
  price: number;         // cents
  compareAtPrice?: number;
  rating: number;        // 3.4 - 4.9
  reviewCount: number;
  shortDescription: string;
  description: string;   // 2-3 paragraphs
  specs: Record<string, string>;
  tags: string[];        // drives search + "related products"
  inStock: boolean;      // exactly 3 products across the catalog are false
  image: string;         // "/images/products/<slug>.png"
}
```

Write real marketing copy — no lorem ipsum. Books get author/pages/publisher specs; apparel gets
sizes/material; electronics get connectivity/battery. This is the difference between "looks like a
real app" and "looks like a test fixture".

---

## 5. Making the numbers realistic

This is the part most likely to be done wrong. Read carefully.

### 5.1 Backend latency — `packages/shared/src/latency.ts`

Every service delays its responses using a **truncated normal distribution**, not `Math.random()`.

```ts
// Box-Muller. Returns ms, clamped to [min, max].
export function normalDelay(meanMs: number, stdDevMs: number, min: number, max: number): number

// Express middleware. Reads per-route config, awaits the delay before next().
export function latencyMiddleware(cfg: LatencyConfig): RequestHandler
```

Budgets — these are the **downstream leaf** budgets. The BFF adds its own small overhead plus the
sum/max of its fan-out, so end-to-end XHR lands in the 300–750ms target.

| Service / route | mean | stddev | min | max |
|---|---|---|---|---|
| catalog list | 90 | 30 | 40 | 220 |
| catalog detail | 70 | 25 | 30 | 180 |
| catalog search | 160 | 55 | 70 | 400 |
| auth login | 240 | 70 | 120 | 600 |
| auth session check | 40 | 15 | 15 | 110 |
| cart read/write | 60 | 20 | 25 | 160 |
| checkout validate | 180 | 60 | 80 | 450 |
| payment-sim authorize | 420 | 140 | 180 | 1100 |
| BFF own overhead | 25 | 10 | 8 | 70 |

Every value must be overridable by env var (`LAT_CATALOG_LIST_MEAN=90` etc.) so the demo can be
retuned without a rebuild. Ship the defaults above in `.env.example`.

Fan-out where it makes the trace interesting: the home endpoint calls catalog three times
(featured, new arrivals, best sellers) **in parallel**; checkout calls cart → catalog (price
re-validation) → payment-sim **in sequence**. That sequential chain is what makes the Dynatrace
service-flow diagram worth showing.

### 5.2 Error and slowness injection

Controlled, low-rate, env-tunable. Defaults:

- `payment-sim`: **3%** of authorizations return `402 card_declined`; **1%** return `500`; **2%**
  take an extra 1500–3000ms (the "slow tail"). Declines must be surfaced in the UI as a friendly
  retry message, not a crash.
- `catalog-service`: **0.5%** of detail requests return `503`. The SPA shows a retry state.
- `auth-service`: login with a password other than the demo password returns `401`. The traffic
  generator deliberately mistypes ~8% of the time so there is real 4xx traffic.

Every injected failure must produce a **real HTTP error status** — not a 200 with an error body —
or Dynatrace will not count it as a failed request.

### 5.3 Frontend LCP 2–4s

Do not add `setTimeout` hacks to the frontend. Get the number honestly:

1. **Hero/product images stay as full-size PNGs.** The LCP element on a product page is the 800×800
   PNG; on category pages it is the first grid tile; on home it is the hero image. Set explicit
   `width`/`height` to keep CLS near zero — we want slow LCP, not bad layout.
2. **Above-the-fold data is fetched, not embedded.** The SPA renders a skeleton, then fires its
   API call. The 300–750ms XHR is inside the LCP window on a hard navigation.
3. **Web font loaded from a self-hosted `@font-face` with `font-display: swap`**, referenced from
   CSS (not preloaded). Adds a natural render step.
4. **No route-level code splitting for the first paint route.** Ship one main bundle; lazy-load only
   the checkout and account routes. Keeps the initial JS payload chunky and honest.
5. **nginx serves images with `Cache-Control: public, max-age=300`** — short, so repeat visitors
   still re-download often enough to keep LCP samples in range instead of collapsing to 200ms.

Then **measure and tune**, don't guess. Package 8 owns verification: if median LCP under the
generator's throttling profile is outside 2–4s, adjust the nginx throttle / image cache TTL /
skeleton delay until it lands. Record the final numbers in the README.

---

## 6. Frontend spec (`apps/web`)

### Routes (BrowserRouter, real paths)

| Path | Page |
|---|---|
| `/` | Home — hero, featured rail, category tiles, new arrivals, best sellers |
| `/c/:categorySlug` | Category — grid, sort, price/rating filters, pagination |
| `/p/:productSlug` | Product detail — gallery, specs, add-to-cart, related products |
| `/search?q=` | Search results |
| `/cart` | Cart — qty edit, remove, promo code field, totals |
| `/checkout` | Checkout — 3 steps (shipping → payment → review) |
| `/order/:orderId` | Order confirmation |
| `/login` | Login (also `/login?next=/checkout`) |
| `/account` | Account overview |
| `/account/orders` | Order history (session-scoped, in-memory) |
| `*` | 404 |

nginx must `try_files $uri /index.html` so deep links survive hard navigation. This is required —
the traffic generator hard-navigates to `/p/<slug>` directly.

### Modularity requirements

The stated goal is easy expansion. Enforce it structurally:

```
apps/web/src/
  app/           routes.tsx, providers, layout shell
  features/      home/ catalog/ product/ cart/ checkout/ auth/ account/ search/
                 -- each feature owns its components, hooks, api calls, types
  components/ui/ Button, Card, Badge, Skeleton, Input, Select, Modal, Rating, Price...
  lib/           apiClient.ts, formatters, hooks
```

Rules for sub-agents: a feature never imports from another feature's internals — cross-feature
sharing goes through `components/ui` or `lib`. Adding a new page = one folder under `features/`
plus one line in `routes.tsx`. All API access goes through `lib/apiClient.ts` (a thin `fetch`
wrapper that sets `x-easyshop-session`, handles JSON, and normalizes errors) — never call `fetch`
directly from a component.

### Design bar

Clean modern retail: white/neutral base, one accent color, generous whitespace, 12-column grid,
sticky header with search + cart badge, footer with fake links. Skeleton loaders on every async
surface (they are also what makes the slow API feel intentional). Mobile-responsive — the traffic
generator uses mobile viewports and the screenshots need to look right.

---

## 7. Backend specs

All services: Express, TypeScript, JSON, `GET /health` (unlatched, no artificial delay), structured
one-line-JSON logs to stdout, `PORT` from env, graceful SIGTERM.

**Session handling:** the SPA generates a UUID on first load, stores it in `localStorage`, and sends
it as `x-easyshop-session` on every request. `storefront-api` forwards it downstream. `cart-service`
and `auth-service` key their in-memory `Map`s off it. Add an LRU cap (~5000 sessions) so the demo
does not leak memory over weeks of generated traffic.

### storefront-api (BFF, :3000) — the only service the browser talks to

| Method | Path | Does |
|---|---|---|
| GET | `/api/home` | parallel fan-out: featured + new + bestsellers + categories |
| GET | `/api/categories` | passthrough |
| GET | `/api/categories/:slug/products` | catalog list, supports `sort`, `page`, filters |
| GET | `/api/products/:slug` | catalog detail + related products (second catalog call) |
| GET | `/api/search?q=` | catalog search |
| GET/POST/PATCH/DELETE | `/api/cart` `/api/cart/items/:id` | cart-service |
| POST | `/api/auth/login`, `/api/auth/logout`, GET `/api/auth/session` | auth-service |
| POST | `/api/checkout/validate` | checkout-service |
| POST | `/api/checkout/submit` | checkout → cart → catalog → payment-sim |
| GET | `/api/orders`, `/api/orders/:id` | checkout-service |

### catalog-service (:3001)
Serves `packages/catalog-data` from memory. Search is a case-insensitive scan over name + tags +
shortDescription. Sorting: relevance, price asc/desc, rating, newest.

### auth-service (:3002)
Six seeded demo users (`ava.chen@example.com` … ), password `easyshop`. Returns an opaque token
(random hex) + a profile. Sessions in a `Map`. Wrong password → `401`.

### cart-service (:3003)
Cart per session. Line items reference product id + qty; totals computed server-side. Promo codes
`SAVE10` (10%) and `FREESHIP` are valid, anything else → `422 invalid_promo`.

### checkout-service (:3004)
`validate` checks address/card shape (Luhn on the card number is fine — it's a demo). `submit`
orchestrates cart read → catalog price re-validation → payment-sim authorize → order creation.
Orders live in memory keyed by session. Order ids look like `ES-8F3K2Q`.

### payment-sim (:3005)
Deliberately the slowest, flakiest leaf. See §5.2.

---

## 8. nginx + Dynatrace (`ops/`)

### nginx.conf essentials

- `listen 8080`, one server block, single origin — no CORS anywhere.
- `location /` → `try_files $uri $uri/ /index.html;`
- `location /api/` → `proxy_pass http://storefront-api:3000;` with `proxy_set_header` for `Host`,
  `X-Forwarded-For`, `X-Forwarded-Proto`, and **pass through all `x-dynatrace*` and `traceparent`
  headers** (nginx drops headers with underscores by default — use hyphens and set
  `underscores_in_headers on;` defensively).
- `location /images/` → static, `Cache-Control: public, max-age=300`.
- **`/index.html` must be served with `Cache-Control: no-store`.** Non-negotiable: OneAgent can only
  inject the RUM script into HTML it actually serves. A cached index.html means silently missing RUM.
- Increase `proxy_read_timeout` to 30s so the payment slow-tail is never cut off.
- Access log in JSON, to stdout.
- Build the image `FROM nginx:1.27` — a stock distro nginx from the official image, so OneAgent
  recognizes and instruments it. Do not use `nginx:alpine`; OneAgent's nginx module support on musl
  is the usual reason auto-injection silently fails.

### OneAgent

The VM host gets a standard **full-stack OneAgent install** (download the installer from the tenant,
`/bin/sh Dynatrace-OneAgent-Linux.sh --set-app-log-content-access=true`). Once installed, OneAgent
auto-detects every container on the host and instruments the Node processes and nginx with no image
changes and no compose changes. Nothing Dynatrace-specific goes into any Dockerfile.

Order of operations matters: **install OneAgent on the host first, then start the stack** (or
`docker compose restart` afterwards). Processes started before OneAgent are not instrumented.

### RUM setup runbook — write this into `ops/dynatrace/README.md`

1. Create a web application in the tenant, matching on the demo host's domain/IP.
2. Confirm auto-injection is on and that `view-source:` on `/` shows the `ruxitagent` script tag in
   `<head>`.
3. Configure **page/view naming** so SPA routes group sensibly (`/p/*` → "Product detail",
   `/c/*` → "Category"), otherwise every product slug becomes its own page.
4. Set **user action naming** for add-to-cart / checkout-submit.
5. Enable **user tagging** — the SPA sets `dtrum.identifyUser(email)` after login (guard behind
   `typeof dtrum !== 'undefined'` so it is a no-op when RUM is absent).
6. **Verify the traffic generator's sessions are not being dropped as bot traffic.** See §9.
7. Optionally upload source maps for readable JS error stacks.

---

## 9. Traffic generator (`apps/traffic-generator`)

Its own container. **Playwright**, driving real browser engines — not HTTP requests. Base image
`mcr.microsoft.com/playwright:v1.4x-jammy`.

### Browser / device profiles

Playwright ships Chromium, Firefox and WebKit. Map them to the requested browser mix with device
descriptors plus explicit UA overrides:

| Profile | Engine | Viewport | Weight |
|---|---|---|---|
| Chrome desktop | chromium | 1920×1080 | 34% |
| Edge desktop | chromium (UA override) | 1536×864 | 12% |
| Safari desktop | webkit | 1440×900 | 9% |
| Firefox desktop | firefox | 1600×900 | 5% |
| Chrome mobile | chromium, `devices['Pixel 7']` | — | 25% |
| Safari mobile | webkit, `devices['iPhone 14']` | — | 15% |

> **Critical:** Playwright's default Chromium UA contains `HeadlessChrome`. Dynatrace RUM filters
> known bot user agents, so those sessions would be silently discarded and the whole demo would
> produce no RUM data. Every context **must** set an explicit, current, real-world UA string, and
> the UA versions should be kept in a single `profiles.ts` table that is easy to refresh. Verify in
> the tenant that sessions are landing before declaring this package done.

Also set per-context `locale`, `timezoneId`, and `geolocation` from a weighted list of US/EU cities
so the RUM geo map is not a single dot.

### Network throttling

Chromium: CDP `Network.emulateNetworkConditions` with per-session values sampled from a normal
distribution — downlink mean 12 Mbps (σ 5, clamped 1.5–50), latency mean 45ms (σ 25, clamped 8–180).
WebKit/Firefox have no CDP: fall back to a `page.route` handler that awaits a sampled delay before
`route.continue()`. Sample **once per session**, not per request — a real user has one connection.

### Personas and flows

Each run picks a persona by weight, then executes its flow with human-like pacing: `waitForTimeout`
sampled from a lognormal think-time (median ~2.5s, occasional 10s+ pauses), real scrolling
(`mouse.wheel` in increments), real clicks on real selectors — never `page.goto` for something a
user would click.

| Persona | Weight | Flow |
|---|---|---|
| Bouncer | 15% | home → scroll → leave |
| Browser | 22% | home → category → product → back → category → product → leave |
| Searcher | 15% | home → search → results → product → related product → leave |
| Cart abandoner | 18% | category → product → add to cart → cart → leave |
| Checkout abandoner | 8% | product → add → cart → checkout step 1 → leave |
| Guest converter | 10% | product → add → cart → checkout → **complete** → confirmation |
| Member converter | 8% | login → home → search → product → add → checkout → **complete** |
| Returning member | 4% | login → account → order history → category → product → leave |

**Hard vs soft navigation mix (required by the LCP goal):** every session starts with a hard
navigation (`page.goto` on a deep link, not always `/`). Within a session, ~25% of transitions are
another hard navigation (simulating a bookmark, a new tab, or a reload), the remaining ~75% are
clicks handled by the SPA router. This yields both page-load LCP samples and route-change views.

~8% of login attempts use a wrong password first, then retry correctly — real 401s.

### Concurrency and control

Env-driven: `CONCURRENT_SESSIONS` (default 4), `SESSIONS_PER_HOUR` (default 120), `TARGET_URL`,
`PERSONA_WEIGHTS_JSON`, `HEADLESS` (default true), `DRY_RUN`. Arrivals follow a Poisson process, and
a diurnal multiplier scales the rate by hour-of-day (peak ~14:00 local, trough ~04:00) so the demo
tenant shows a believable daily traffic curve rather than a flat line.

Restart-safe, logs one JSON line per completed session (persona, profile, duration, steps, outcome).
Never crash the container on a single failed session — catch, log, continue.

---

## 10. Work packages for sub-agents

Dependencies in brackets. Packages at the same level can run in parallel.

**Wave 1 — foundation (parallel)**
- **P1 — Scaffold.** npm workspace, root configs, `packages/shared` (types, `normalDelay`,
  `latencyMiddleware`, logger, http helper), `.env.example`, Makefile, empty compose skeleton.
- **P2 — Catalog data.** Copy the 50 images, author `products.ts` / `categories.ts` with real copy
  per §4. Pure data, zero deps.

**Wave 2 — services (parallel) [P1, P2]**
- **P3 — catalog-service + auth-service.**
- **P4 — cart-service + checkout-service + payment-sim** (including failure injection, §5.2).
- **P5 — storefront-api BFF.** All routes in §7, correct fan-out shapes, header propagation.

**Wave 3 [P5]**
- **P6 — nginx + compose.** `ops/nginx/*`, full `docker-compose.yml`, health checks, `depends_on`,
  a shared bridge network, restart policies. Stack must come up with one `docker compose up -d`.

**Wave 4 [P2, P5] — the big one, split if needed**
- **P7a — Design system + shell.** Tailwind config, `components/ui/*`, header/footer/layout,
  `lib/apiClient.ts`, `routes.tsx`, skeletons.
- **P7b — Pages.** Home, category, product, search, cart, checkout, confirmation, login, account,
  404. Depends on P7a's primitives.

**Wave 5 [P6, P7]**
- **P8 — Traffic generator.** Everything in §9.
- **P9 — Dynatrace runbook + tuning.** `ops/dynatrace/README.md`, verify RUM injection, verify
  traces stitch browser → nginx → BFF → services, then **tune the latency and image knobs until
  measured LCP is 2–4s and measured XHR is 300–750ms**, and write the measured numbers into the
  root README.

### Rules for every sub-agent
1. TypeScript strict mode. No `any` in exported signatures.
2. Never call `fetch` from a React component; never call another service from a route handler
   without going through `packages/shared/src/http.ts`.
3. Every artificial delay and failure rate is an env var with a documented default.
4. No Dynatrace SDK, no OpenTelemetry, no APM libraries in application code. Instrumentation is
   OneAgent's job. The only Dynatrace-aware code in the repo is the guarded `dtrum.identifyUser`
   call and the RUM runbook.
5. Do not add a database, an ORM, Redis, or a message queue.
6. Leave the code obvious. This gets read on stage.

---

## 11. Verification

Run in order; each must pass before moving on.

**Stack health**
```bash
docker compose up -d && docker compose ps        # all healthy
curl -s localhost:8080/health                    # nginx up
for p in 3000 3001 3002 3003 3004 3005; do curl -s localhost:$p/health; done
```

**Functional — API**
```bash
curl -s localhost:8080/api/home | jq '.featured | length'          # > 0
curl -s localhost:8080/api/products/wireless-headphones | jq .name
curl -s localhost:8080/api/search?q=wool | jq '.results | length'   # > 0
curl -s -X POST localhost:8080/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"ava.chen@example.com","password":"wrong"}' -o /dev/null -w '%{http_code}\n'   # 401
```

**Functional — SPA.** Hard-navigate to `/p/wireless-headphones` and `/c/books` directly — both must
render (proves `try_files`). Then click through category → product → add to cart → checkout →
confirmation in a real browser and confirm no console errors.

**Latency shape**
```bash
for i in $(seq 1 40); do
  curl -s -o /dev/null -w '%{time_total}\n' localhost:8080/api/categories/electronics/products
done | sort -n | awk '{a[NR]=$1} END {print "p50", a[int(NR*0.5)], "p95", a[int(NR*0.95)]}'
```
p50 should sit near 0.30–0.45s, p95 under 0.9s.

**Error injection.** 200 checkout submits → roughly 3% `402`, ~1% `500`. Confirm the SPA shows a
decline message rather than a blank screen.

**Traffic generator.** `DRY_RUN=1` first, then `CONCURRENT_SESSIONS=2` for 15 minutes. Confirm the
session log shows all personas firing, a spread of browser profiles, and no unhandled rejections.

**Dynatrace — the actual acceptance test.**
- `view-source:` on `/` contains the `ruxitagent` script tag.
- RUM sessions from the generator appear in the tenant, with **six distinct browser/OS combinations**
  and a spread of geographies — confirming the UA spoofing beat bot filtering.
- Median **LCP is 2–4s**; XHR action durations cluster **300–750ms**.
- The service flow shows `nginx → storefront-api → {catalog, auth, cart, checkout} → payment-sim`,
  and a checkout trace has the full sequential chain.
- Failure rate on `payment-sim` is non-zero and roughly matches the configured rate.

Record the final measured LCP/XHR/failure numbers plus the tuned env values in the root `README.md`.
