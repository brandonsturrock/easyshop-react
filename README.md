# EasyShop — Dynatrace Demo Storefront

EasyShop is a modular, containerized e-commerce storefront built to populate a Dynatrace demo
tenant with realistic observability data: RUM sessions, Core Web Vitals, distributed traces,
multi-tier service flow, and a small, controlled amount of injected failure.

It is **not** a production application. No real users, no real money, no real accounts. All
meaningful load comes from a dedicated Playwright-based traffic generator driving real browsers
through human-like shopping journeys; a Dynatrace OneAgent installed on the host instruments
every process with zero manual configuration.

## Architecture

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

Every hop is plain HTTP/JSON so OneAgent stitches the distributed trace automatically. State is
in-memory only — no database. See the full build plan for details on each service.

### Stack

- **Frontend:** Vite + React 18 + TypeScript, `react-router-dom` (`BrowserRouter`), Tailwind CSS
- **Edge:** nginx (stock `nginx:1.27` — not alpine), serves the SPA + images, injects RUM, proxies `/api/*`
- **API tier:** Node 22 + Express (TypeScript) BFF (`storefront-api`)
- **Downstream services:** `catalog-service`, `auth-service`, `cart-service`, `checkout-service`, `payment-sim`
- **Traffic generation:** Playwright, real browser engines (Chromium/Firefox/WebKit), spoofed UAs, throttled network
- **Deploy:** Docker Compose on a Linux VM; Dynatrace OneAgent full-stack install on the host

## Repository layout

```
easyshop/
  docker-compose.yml
  .env.example
  README.md
  Makefile
  packages/
    shared/          # TS types + latency helper, consumed by all Node services
    catalog-data/     # single source of truth for products & categories
  apps/
    web/                 # Vite + React SPA
    storefront-api/      # Node BFF
    catalog-service/
    auth-service/
    cart-service/
    checkout-service/
    payment-sim/
    traffic-generator/   # Playwright
  ops/
    nginx/               # nginx.conf + Dockerfile
    dynatrace/            # OneAgent + RUM setup runbook
```

## Quickstart

```bash
cp .env.example .env

# install workspace dependencies
make install
# or: npm install

# build all workspaces
make build
# or: npm run build

# bring up the full stack
make up
# or: docker compose up -d

make ps      # check container health
make logs    # tail logs from every service

# generate traffic (Playwright browsers, real user journeys)
make traffic        # foreground, Ctrl-C to stop
make traffic-up     # background, for a demo that should keep producing load
make traffic-logs   # one JSON line per finished session
make traffic-stop
make traffic-smoke  # eight sessions back to back, then exit

# measure LCP + XHR through the same throttling the generator uses
make measure

make down    # stop the stack
make clean   # stop, remove volumes, clean build artifacts
```

Once the stack is up, the storefront is served at `http://localhost:8080`.

For Dynatrace OneAgent installation and RUM configuration, see `ops/dynatrace/README.md`.

## Measured performance

Measured with `make measure` (12–18 hard navigations through the traffic generator's own browser
profiles and per-session network throttling: 12 Mbps ± 5, 45 ms ± 25 RTT), against the compose
stack on a developer machine. Re-run it on the VM — the LAT_* knobs are the dial.

| Metric | Target | Measured | Tuned env values |
|---|---|---|---|
| Median LCP (all routes) | 2–4s | **2.08s** (p95 4.07s) | no throttle or cache change needed; `/images/` stays `max-age=300` |
| LCP by route | — | home 0.68s · category 2.96s · product 2.66s | home's hero PNG is not behind an XHR, so it is the fast outlier |
| XHR action duration (p50/p95) | 300–750ms | **347ms / 577ms** | `LAT_CATALOG_LIST` 360±90, `LAT_CATALOG_DETAIL` 330±80, `LAT_CATALOG_SEARCH` 400±110, `LAT_CART` 240±70, `LAT_CHECKOUT_VALIDATE` 380±100, `LAT_AUTH_LOGIN` 480±120, `LAT_AUTH_SESSION` 90±30 |
| `payment-sim` failure rate | ~4% (3% decline + 1% error) | as configured | `PAYMENT_DECLINE_RATE=0.03`, `PAYMENT_ERROR_RATE=0.01`, `PAYMENT_SLOW_RATE=0.02` |
| `catalog-service` detail failure rate | ~0.5% | as configured | `CATALOG_DETAIL_ERROR_RATE=0.005` |

The plan's §5.1 latency table was a first guess and produced an XHR p50 of ~110ms — well under
target. The values above supersede it, and are set in both `.env.example` and the in-code service
defaults so they cannot drift apart. See `docs/build-log/wave-5.md` for the before/after numbers.
