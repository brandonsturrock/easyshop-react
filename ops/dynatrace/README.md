# Dynatrace runbook — EasyShop

Everything the demo needs from Dynatrace, in the order it has to happen. There is **no Dynatrace
code in this repository**: no SDK, no OpenTelemetry, no agent library. A full-stack OneAgent on the
host instruments nginx and every Node process, and injects the RUM script at the edge. The only
Dynatrace-aware line in the application is the guarded `window.dtrum.identifyUser()` call in
`apps/web/src/lib/rum.ts`.

---

## 1. Order of operations on the VM

```bash
# 1. Install OneAgent FIRST — full-stack, on the HOST (not in a container).
#    Processes that were already running when the agent lands are NOT instrumented.
/bin/sh Dynatrace-OneAgent-Linux-x86-*.sh \
  --set-app-log-content-access=true \
  --set-infra-only=false

# 2. Confirm the agent is up before starting anything.
systemctl status oneagent
sudo /opt/dynatrace/oneagent/agent/tools/oneagentctl --get-host-id

# 3. Then, and only then, bring up the stack.
cd easyshop
make up
make ps          # every container healthy

# 4. Start the shoppers.
make traffic-up  # background; `make traffic-logs` to watch, `make traffic-stop` to stop
```

If the stack was already running when OneAgent was installed: `docker compose restart`. Nothing
else recovers the missing instrumentation.

---

## 2. Verify the four things that can silently fail

Work down this list before believing anything in the tenant. Each of these produces *no error* —
just missing data.

### 2.1 Processes are instrumented

**Dynatrace → Hosts →** the VM **→ Processes**. Expect eight process groups: `nginx` and seven
`node` groups (six services + whatever the traffic generator's browsers register as).

If Node processes are missing: the images must be glibc. Every service image is
`node:22-bookworm-slim` and the edge is `nginx:1.27` (Debian) for exactly this reason — OneAgent's
Node and nginx modules do not attach to musl/alpine builds, and the failure is silent.

### 2.2 RUM is actually injected

```bash
curl -s -H 'Host: easyshop.demo' http://<vm>/ | grep -c 'ruxitagentjs'   # expect >= 1
curl -sI -H 'Host: easyshop.demo' http://<vm>/ | grep -i cache-control    # expect: no-store
```

- The agent injects into HTML **it serves**, so `index.html` is served `no-store`
  (`ops/nginx/nginx.conf`). A cached index.html means a page with no agent in it and silently zero
  RUM.
- In the tenant: **Web applications → EasyShop → Application settings → Injection**. Auto-injection
  must be enabled for this application.
- Every browser request carries `Host: easyshop.demo` (the generator navigates to
  `http://easyshop.demo`, a compose network alias on nginx), so create the application detection
  rule on **domain contains `easyshop.demo`** rather than on an IP or a port. `.demo` is not a
  delegated TLD — none of these names can reach a real site.

### 2.3 Sessions are not being dropped as bots

This is the failure mode that wastes a whole afternoon. Playwright's stock Chromium user agent
contains `HeadlessChrome`, and Dynatrace RUM filters known bot user agents — the sessions vanish
with no error anywhere.

Every browser context sets an explicit, real-world UA from
`apps/traffic-generator/src/profiles.ts`, and the version numbers are filled in from the browser
Playwright actually launched, so they stay current across upgrades. The generator also logs a
warning if a `Headless` UA ever leaks into a session.

Verify: **User sessions**, filter last 30 minutes, group by browser. Expect the mix Chrome ~46%
(desktop + Edge), Chrome mobile ~25%, Safari ~24% (desktop + iPhone), Firefox ~5%.

If sessions still do not appear, check **Settings → Web and mobile monitoring → Bot detection** and
confirm nothing matches the generator's UAs.

### 2.4 Traces stitch end to end

**Distributed traces**, filter on `/api/checkout/submit`. One trace must contain:

```
browser (RUM action)          easyshop.demo
  └─ nginx
      └─ storefront-api         api.easyshop.demo:3000
          ├─ cart-service       cart.easyshop.demo:3003
          ├─ catalog-service    catalog.easyshop.demo:3001
          └─ payment-sim        payments.easyshop.demo:3005
```

Outgoing calls are named after those aliases, which is what makes the service flow read like an
estate. They come from `*_SERVICE_URL` / `PAYMENT_SIM_URL` in `.env` and the matching in-code
defaults; change both together or the two disagree.

Header propagation is what makes this work, and it is easy to break:

- `underscores_in_headers on` and no `proxy_set_header` that clears `traceparent`, `tracestate`,
  `x-dynatrace*` or `x-easyshop-session` (`ops/nginx/nginx.conf`).
- Every service-to-service call goes through `packages/shared/src/http.ts`, which copies those
  headers onto the outbound request. A route handler that calls `fetch` directly would break the
  trace — that is why nothing does.

Quick local sanity check that the proxy passes trace context through at all:

```bash
curl -s -o /dev/null -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' \
  -H 'Host: easyshop.demo' http://<vm>/api/home
```

---

## 3. What the demo shows, and where

| Story | Where in Dynatrace | Produced by |
|---|---|---|
| Real user sessions, browser + geo mix | User sessions | traffic-generator profiles/geo tables |
| Core Web Vitals, LCP by page | Web application → Performance | Full-size PNGs + fetched above-the-fold data |
| Service flow across five tiers | Services → storefront-api → Service flow | BFF fan-out |
| Sequential slow chain | Distributed traces → `/api/checkout/submit` | cart → catalog → payment-sim |
| Parallel fan-out | Distributed traces → `/api/home` | three catalog calls in parallel |
| Failure analysis, 402/500 | Services → payment-sim → Failures | `PAYMENT_DECLINE_RATE`, `PAYMENT_ERROR_RATE` |
| 4xx from real user error | Services → auth-service | `TRAFFIC_WRONG_PASSWORD_RATE` (~8% of logins) |
| Slow tail / response-time hotspot | payment-sim response time distribution | `PAYMENT_SLOW_RATE` |
| User identification | User sessions → filter by user | `dtrum.identifyUser(email)` after login |
| Daily traffic curve | Any timeseries over 24h | `TRAFFIC_DIURNAL*` (peak 14:00, trough 02:00) |

---

## 4. Tuning knobs

All latency and failure knobs are environment variables in `.env` (documented in `.env.example`);
the same values are the in-code defaults, so the two never disagree. Changing them needs a
`docker compose up -d` of the affected service, not a rebuild.

Measure after every change — do not guess:

```bash
make measure     # 12 throttled page loads, prints LCP and XHR percentiles per route
```

The measured baseline this repo is tuned to is in the root `README.md`. Targets: median LCP
2–4s, XHR 300–750ms.

The generator's own shape:

| Variable | Default | Effect |
|---|---|---|
| `SESSIONS_PER_HOUR` | 120 | Poisson arrival rate, before the diurnal multiplier |
| `CONCURRENT_SESSIONS` | 4 | Hard cap on parallel browsers; arrivals over the cap are dropped and logged |
| `PERSONA_WEIGHTS_JSON` | plan §9 mix | Shifts conversion vs bounce vs abandonment |
| `TRAFFIC_HARD_NAV_RATE` | 0.25 | Share of in-session transitions that are full page loads (LCP samples) |
| `NET_DOWNLINK_*`, `NET_LATENCY_*` | 12 Mbps / 45 ms | Per-session throttling, sampled once per session |
| `MAX_SESSIONS` | 0 | 0 = run forever; N = exit after N sessions (smoke tests) |
| `DRY_RUN` | false | Picks personas/profiles and logs them without launching a browser |

---

## 5. DOM hooks for RUM configuration

The SPA carries stable **ids and classes** for configuration to target, plus plain `data-*`
attributes where the value is not on screen. Nothing here is Dynatrace-branded and nothing is
styled — the `es-` classes have no CSS rules, so they are safe to key on and safe to leave alone.

### Page identity

Each route root carries an id and a class: `#page-home`, `#page-category`, `#page-product`,
`#page-search`, `#page-cart`, `#page-checkout`, `#page-order-confirmation`, `#page-login`,
`#page-account`, `#page-order-history`, `#page-not-found` (and `.es-page-<name>` on the same
element). `#page-order-confirmation` also carries `.es-conversion-purchase` — that is the element
to key the purchase conversion goal on.

### Actions (user action naming)

Singular controls have an id; repeated ones only a class.

| Element | id | class |
|---|---|---|
| Add to cart / Buy now | `#add-to-cart`, `#buy-now` | `.es-add-to-cart`, `.es-buy-now` |
| Cart → checkout | `#go-to-checkout` | `.es-checkout-cta` |
| Checkout steps | `#continue-to-payment`, `#review-order`, `#place-order` | `.es-continue-to-payment`, `.es-review-order`, `.es-place-order`, `.es-checkout-back` |
| Sign in / sign out | `#sign-in`, `#sign-out` | `.es-sign-in`, `.es-sign-out` |
| Header | `#site-logo`, `#cart-link`, `#site-search` | `.es-logo`, `.es-cart-link`, `.es-search-form`, `.es-search-input`, `.es-nav-category`, `.es-account-link`, `.es-signin-link`, `.es-menu-toggle` |
| Product tiles / rails | — | `.es-product-tile`, `.es-product-grid`, `.es-rail`, `.es-category-tile`, `.es-related-products`, `.es-hero-cta` |
| Cart lines | — | `.es-cart-line`, `.es-remove-line`, `.es-apply-promo`, `.es-quantity-increase`, `.es-quantity-decrease` |
| Listing controls | `#category-sort`, `#search-sort` | `.es-sort`, `.es-filters`, `.es-filter-price`, `.es-filter-rating`, `.es-filter-option`, `.es-clear-filters`, `.es-pagination`, `.es-page-prev`, `.es-page-next`, `.es-page-number` |
| Orders | — | `.es-order-link`, `.es-view-order-history`, `.es-keep-shopping` |
| Errors and empty states | — | `.es-error`, `.es-error-message`, `.es-state-error`, `.es-state-empty`, `.es-alert`, `.es-alert-danger/-success/-info`, `.es-retry` |

### Values

Where the value is visible, capture the **text of an id**: `#cart-item-count`, `#cart-total`,
`#order-id`, `#order-total`, `#search-result-count`, `#category-result-count` (and
`.es-error-message` for the failure text).

Where it is not visible, it is a plain `data-*` attribute:

| Attribute | Where |
|---|---|
| `data-product`, `data-product-id`, `data-product-name`, `data-price` | product page root, product tiles, add-to-cart, cart lines |
| `data-category`, `data-category-name` | category root, tiles, header nav |
| `data-sort`, `data-page-number`, `data-result-count` | category + search roots, pagination |
| `data-search-term`, `data-zero-results` | search root |
| `data-cart-count`, `data-cart-lines`, `data-cart-total` | header cart link, cart + checkout roots |
| `data-step` | checkout root (`shipping` / `payment` / `review`) |
| `data-order-id`, `data-order-total`, `data-order-lines`, `data-order-count` | confirmation root, order links, account |
| `data-signed-in`, `data-user-email` | header account link, account root |
| `data-quantity`, `data-in-stock`, `data-value`, `data-error`, `data-event` | steppers, product, filters, alerts |

Adding a hook to a new component: pass `id`, `className` or a `data-*` prop as normal — `Button`,
`ButtonLink`, `Card`, `CardBody`, `Input` and `Select` forward unknown props (and merge
`className`) onto the underlying element.

## 6. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| No RUM data at all | `index.html` cached, or injection disabled | Confirm `Cache-Control: no-store` on `/`; enable auto-injection |
| RUM script present, no sessions | Bot filtering ate the traffic | Check UAs in `profiles.ts`; look for the generator's `headless user agent leaked` warning |
| No Node services in Dynatrace | Containers started before OneAgent, or musl base image | `docker compose restart`; keep the `bookworm-slim`/Debian bases |
| Traces stop at nginx | A header rewrite dropped trace context | Re-check `ops/nginx/nginx.conf`; no service may call another without `packages/shared/src/http.ts` |
| Every LCP is ~200ms | Images served with a long cache | `/images/` must stay `max-age=300` — repeat visitors have to re-download |
| Generator logs `arrival skipped, at capacity` | Sessions last longer than the arrival gap | Raise `CONCURRENT_SESSIONS` or lower `SESSIONS_PER_HOUR` |
| Chromium crashes in the container | `/dev/shm` too small | `shm_size: "1gb"` is already set on the service — do not remove it |
| `easyshop.demo` does not resolve from the VM's own browser | Aliases are docker-internal | Add `127.0.0.1 easyshop.demo` to the VM's `/etc/hosts`; the generator does not need it |
| nginx will not start, port 80 in use | Something else owns :80 | Set `NGINX_HTTP_PORT` in `.env`; nothing inside the stack depends on the published port |
