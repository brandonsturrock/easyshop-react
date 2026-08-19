# Wave 6 — Demo domain naming (post-plan)

Not a plan work package. Added after wave 5 so the demo reads as a domain-shaped estate in
Dynatrace instead of a pile of container names.

## The names

Every one of these is a **docker-compose network alias**, not a real host. `.demo` is not a
delegated TLD, so nothing here can resolve to — or be mistaken for — a live site.

| Alias | Container | Port |
|---|---|---|
| `easyshop.demo`, `www.easyshop.demo` | nginx | 80 (and 8080) |
| `api.easyshop.demo` | storefront-api | 3000 |
| `catalog.easyshop.demo` | catalog-service | 3001 |
| `auth.easyshop.demo` | auth-service | 3002 |
| `cart.easyshop.demo` | cart-service | 3003 |
| `checkout.easyshop.demo` | checkout-service | 3004 |
| `payments.easyshop.demo` | payment-sim | 3005 |

## What changed

- `docker-compose.yml` — per-service `networks.easyshop.aliases`; nginx publishes
  `${NGINX_HTTP_PORT:-80}:80` alongside `${NGINX_PORT:-8080}:8080`.
- `ops/nginx/nginx.conf` — `listen 80;` added next to 8080, and
  `server_name easyshop.demo www.easyshop.demo localhost _;`. Port 80 exists so browsers reach
  `http://easyshop.demo` with **no port in the Host header** — the Dynatrace application should be
  detected on the domain, not on an IP:port.
- `.env` / `.env.example` — `*_SERVICE_URL`, `PAYMENT_SIM_URL` and `TARGET_URL` now use the
  aliases; new `NGINX_HTTP_PORT=80`.
- In-code defaults updated to match, in `apps/storefront-api/src/config.ts`,
  `apps/checkout-service/src/index.ts` and `apps/traffic-generator/src/config.ts`. Env and code
  must never disagree on stage.
- README architecture diagram + hosts-file note; `ops/dynatrace/README.md` verification commands
  now send `Host: easyshop.demo`, and the application-detection rule is documented as
  "domain contains easyshop.demo".

Host access: `127.0.0.1 easyshop.demo www.easyshop.demo` in `/etc/hosts` gives
`http://easyshop.demo`. The traffic generator never needs it — docker DNS resolves the alias
inside the network. `localhost:8080` still works exactly as before.

## Verification

- `docker compose config -q` OK; all seven images rebuilt; all seven containers healthy.
- `curl -H 'Host: easyshop.demo' http://127.0.0.1/` → 200; `http://127.0.0.1:8080/` → 200;
  `/api/home` through the demo host → 8 featured products.
- BFF → alias hop, from inside the container:
  `fetch('http://catalog.easyshop.demo:3001/health')` → `{"status":"ok","service":"catalog-service"}`.
- Four live generator sessions against `http://easyshop.demo`, including a completed
  memberConverter checkout on Chrome mobile. No errors.
- `make measure` after the change: LCP p50 **2.61s** (home 0.68 / category 3.99 / product 3.00),
  XHR p50 **372ms** / p95 **608ms** — both still inside the 2–4s and 300–750ms targets.
- `npm run typecheck` clean, `npm test --workspaces` — 79 tests pass.
