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
make traffic

make down    # stop the stack
make clean   # stop, remove volumes, clean build artifacts
```

Once the stack is up, the storefront is served at `http://localhost:8080`.

For Dynatrace OneAgent installation and RUM configuration, see `ops/dynatrace/README.md`.

## Measured performance

_Placeholder — filled in by package P9 after tuning against a live Dynatrace tenant._

| Metric | Target | Measured | Tuned env values |
|---|---|---|---|
| Median LCP | 2–4s | _TBD_ | _TBD_ |
| XHR action duration (p50/p95) | 300–750ms | _TBD_ | _TBD_ |
| `payment-sim` failure rate | ~4% (3% decline + 1% error) | _TBD_ | _TBD_ |
| `catalog-service` detail failure rate | ~0.5% | _TBD_ | _TBD_ |

