# Wave 3 — nginx edge + docker-compose

**Status: complete and verified live in containers.** Package P6, one opus agent.

## What exists now
```
ops/nginx/nginx.conf                the edge config (used by BOTH images)
ops/nginx/Dockerfile                REAL: web-build (node:22-bookworm-slim) -> nginx:1.27
ops/nginx/Dockerfile.placeholder    TEMPORARY — Wave 4 deletes
ops/nginx/placeholder/index.html    TEMPORARY — Wave 4 deletes
docker-compose.yml                  7 services; default path is the REAL image
docker-compose.placeholder.yml      TEMPORARY override (one key: build.dockerfile)
.dockerignore                       deliberately does NOT exclude catalog-data/images
apps/*/Dockerfile                   six services, multi-stage, non-root
```

`docker compose up -d` brings all seven up healthy.

## nginx location rules (frozen)

| location | cache | notes |
|---|---|---|
| `= /index.html` + all try_files fallbacks | `no-store, no-cache, must-revalidate` + `Pragma`/`Expires: 0` | **RUM injection target** |
| `/` | — | `try_files $uri $uri/ /index.html` re-enters `= /index.html`, so deep links inherit no-store |
| `/api/` | `proxy_hide_header Cache-Control` + no-store | `proxy_pass http://storefront-api:3000` **without trailing URI** so the `/api` prefix is preserved |
| `/images/products/` | `public, max-age=300` | `gzip off` — PNG weight is load-bearing for LCP |
| `/assets/` | `public, max-age=31536000, immutable` | Vite content-hashed |
| `= /health` | — | `{"status":"ok","service":"nginx"}` for the healthcheck |

http-level: `underscores_in_headers on`, JSON access log to stdout including `request_time`,
`upstream_response_time`, `upstream_status`, `traceparent`, `session` (P9 will use these when
tuning), gzip for text/JSON/SVG only, `server_tokens off`.

Timeouts: connect 5s / send 30s / **read 30s** — payment-sim's 1.5-3s slow tail is never cut off.

## Proven, not assumed

- `curl -sI localhost:8080/` -> `Cache-Control: no-store, no-cache, must-revalidate`
- deep links `/p/<slug>`, `/c/electronics`, `/order/ES-...` -> 200 text/html, no-store preserved
- `/api/home` through the proxy -> real BFF JSON
- `wireless-headphones.png` -> 674,587 bytes, `max-age=300`, **not** gzipped; HTML **is** gzipped
- **header passthrough proved at BOTH hops** by temporarily swapping in header-echo containers
  (no `apps/*` source touched): nginx -> BFF preserved `traceparent`, `tracestate`, `x-dynatrace`,
  `x-dynatrace-origin`, an underscore-style header (proving `underscores_in_headers on`),
  `x-easyshop-session`, and the un-stripped `/api/home` path. Then BFF -> catalog-service
  preserved the same set. Functionally confirmed against the real cart-service: session isolates
  cart state, missing header -> 400.
- 12s upstream response completes (read timeout honoured)
- nginx = Debian 12 / nginx 1.27.5; all six Node services = Debian 12, glibc 2.36, `whoami` -> `node`
  (non-root), PID 1 = `/sbin/docker-init` so SIGTERM reaches the app and graceful shutdown logs fire
- **full live checkout through the containerized stack**: order `ES-NOZ1Y1`

Independent re-audit after the agent finished: zero `alpine` in any build file (only comments
warning against it), base images are 1×`nginx:1.27` + 13×`node:22-bookworm-slim`, `.dockerignore`
keeps the images in, both compose files validate, only nginx publishes a port, and all six Node
services resolve `init: true` (set via a YAML anchor — a raw grep undercounts it; nginx correctly
omits it since it handles signals itself).

## Wave 4 must do these
1. **Delete** `ops/nginx/Dockerfile.placeholder`, `ops/nginx/placeholder/`,
   `docker-compose.placeholder.yml`, and the placeholder Makefile targets.
2. Confirm `npm run build -w @easyshop/web` emits `apps/web/dist/index.html`. The real
   Dockerfile's web-build stage is **unexercised** — only its guard has run.
3. Add `COPY apps/web/package.json apps/web/` to the six service Dockerfiles' manifest list
   (a comment marks the exact spot) so `npm ci` stays in sync with the lockfile.

## Could not prove here
**RUM injection itself** — no OneAgent on this Mac. Every precondition is verified (Debian nginx
1.27, no-store HTML with a real `<head>`, unmangled trace headers, plain HTTP/JSON hops), but the
actual `ruxitagent` script tag is P9's tenant-side check.

## Other notes
- `env_file: .env` is mandatory on compose 2.20 (`required: false` needs 2.24), so `make up` /
  `make build` / `make config` seed `.env` from `.env.example` when absent. `.env` is gitignored.
- Images ~250MB per service, 237MB nginx (Debian bases, devDeps pruned).
- nginx resolves `storefront-api` once at config load; a normal `up`/`restart` recreates nginx, so
  this only matters if the BFF is replaced out-of-band (`nginx -s reload` fixes it).

## Usage
P6: **110,695 tokens**, 51 tool calls, 13m 44s. Orchestration + audit ~15k.
Running project total: **~680k**.
