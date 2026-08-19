# Wave 5 — Traffic generator + Dynatrace tuning

**Status: complete, verified against the running containerized stack.** Packages P8 + P9, built
inline (no sub-agent). `apps/traffic-generator` and `ops/dynatrace/` did not exist before this wave.

## What exists now

```
apps/traffic-generator/
  Dockerfile                    mcr.microsoft.com/playwright:v1.62.1-jammy, two stages
  src/
    index.ts        Poisson arrival loop, diurnal multiplier, concurrency cap, graceful drain
    measure.ts      P9 harness: LCP + /api XHR percentiles under the same throttling
    config.ts       every knob, read once from env, defaults == .env.example
    profiles.ts     6 browser/device profiles + 10 US/EU geo profiles, UA templates
    throttle.ts     per-session network conditions (CDP for chromium, route delay otherwise)
    human.ts        weighted choice, lognormal think time, real scrolling
    catalog.ts      slugs/search terms/demo emails, sourced from @easyshop/catalog-data
    steps.ts        the shopper vocabulary — real selectors, no API calls
    personas.ts     the eight flows from plan §9
ops/dynatrace/README.md         the runbook: install order, the four silent failures, knobs
```

New make targets: `traffic`, `traffic-up`, `traffic-logs`, `traffic-stop`, `traffic-smoke`,
`measure`. The compose placeholder is now a real `traffic-generator` service behind the
`traffic` profile (`shm_size: 1gb`, `depends_on: nginx healthy`).

## P8 — what the generator actually does

- **Six browser profiles** at the plan's weights across all three engines. Every context sets an
  explicit real-world UA; `%CHROME%`/`%FIREFOX%`/`%SAFARI%` in `profiles.ts` are filled in from the
  version of the browser Playwright launched, so upgrading Playwright refreshes the UA. The loop
  logs a warning if a `Headless` UA ever reaches a session.
- **Ten US/EU geo profiles** (locale + timezone + geolocation), weighted.
- **Throttling sampled once per session.** Chromium gets real bandwidth shaping over CDP; WebKit
  and Firefox get a context route handler that awaits the sampled RTT (latency only — the half
  that matters for LCP).
- **Eight personas** at the plan's weights, with lognormal think time, real wheel scrolling, real
  clicks on real selectors. Every session opens with a hard navigation onto a weighted deep link
  (40% `/`, 30% `/c/…`, 25% `/p/…`, 5% `/search`), and ~25% of in-session transitions are another
  hard navigation.
- **Arrivals are Poisson**, rate = `SESSIONS_PER_HOUR` × a cosine diurnal multiplier (peak 14:00,
  trough 02:00, 0.25×–1.75×). Over the concurrency cap, arrivals are dropped and counted, not
  queued. `SIGTERM` drains in-flight sessions and closes the browsers.
- **One JSON line per finished session**: persona, profile, engine, city, UA, sampled network,
  duration, the ordered step list, hard/soft nav counts, outcome. A failed session is logged and
  the loop continues.

Browsers are launched once per engine and shared; each session gets its own **context**, which is
what makes it a distinct RUM session.

## Two real bugs this wave found

1. **`crypto.randomUUID` is not a function** — `apps/web/src/lib/session.ts`.
   `crypto.randomUUID()` only exists in a **secure context**. The demo is served over plain
   `http://` from a VM, so the very first API call threw and the entire SPA sat in its error state:
   no products, no cart, nothing. It worked in wave 4 only because browsers treat `localhost` as
   secure, which is exactly why nobody saw it. Fixed with a `getRandomValues` fallback and a final
   non-crypto fallback. **This would have broken the demo on the VM regardless of the generator.**
2. **`mouse.wheel` is unsupported in mobile WebKit** — the iPhone profile died on the first scroll.
   `human.ts` now falls back to a scripted `window.scrollBy` per page after the first failure.

`placeOrder` reads the outcome from the `/api/checkout/submit` response (200 / 402 / other)
instead of the DOM: on a retry the previous attempt's error alert is still on screen and would
otherwise read as a fresh decline. And `PERSONA_WEIGHTS_JSON` **replaces** the mix rather than
merging into it, so `{"guestConverter":1}` really means "nothing but converters" — the merge
semantics made a forced-persona test quietly produce the default mix.

Two smaller fixes came out of the first live run: steps now wait for the async data behind a route
(the grid is a skeleton until the XHR lands, so "click a product" was finding nothing), and
capacity-skip warnings are logged for the first and then every 25th, not every one.

## P9 — measured, then tuned

`make measure` does 12 throttled hard navigations (Chromium — WebKit does not implement the LCP
API and Firefox only behind a flag), reads LCP from a `PerformanceObserver` installed via an init
script, and reads every `/api/*` entry from the resource timeline.

**Baseline with the plan's §5.1 budgets:**

| Metric | Target | Measured |
|---|---|---|
| LCP p50 / p95 | 2000–4000ms | 2108 / 3036 |
| XHR p50 / p95 | 300–750ms | **111 / 183** |

LCP was already in band once the generator's throttling was applied — the wave-4 note about
"LCP ~0.1-0.3s" was an artifact of measuring on an unthrottled localhost, not a real gap. **No
nginx throttle, no image cache change and no skeleton delay were needed**; the `max-age=300` on
`/images/` stays exactly as wave 3 shipped it.

XHR was 3–4× too fast, so the leaf budgets were raised. The plan's §5.1 table is superseded by:

| Knob | mean | stddev | min | max |
|---|---|---|---|---|
| `LAT_CATALOG_LIST` | 360 | 90 | 180 | 700 |
| `LAT_CATALOG_DETAIL` | 330 | 80 | 160 | 650 |
| `LAT_CATALOG_SEARCH` | 400 | 110 | 200 | 800 |
| `LAT_AUTH_LOGIN` | 480 | 120 | 240 | 900 |
| `LAT_AUTH_SESSION` | 90 | 30 | 40 | 220 |
| `LAT_CART` | 240 | 70 | 110 | 500 |
| `LAT_CHECKOUT_VALIDATE` | 380 | 100 | 180 | 700 |
| `LAT_PAYMENT_AUTHORIZE` | 420 | 140 | 180 | 1100 | *(unchanged — the deliberate slow call)* |
| `LAT_BFF_OVERHEAD` | 25 | 10 | 8 | 70 | *(unchanged)* |

These are set in **both** `.env`/`.env.example` **and** the in-code defaults, so the two can never
disagree on stage.

**After tuning (18 samples):**

| Route | LCP p50 | LCP p95 | XHR p50 |
|---|---|---|---|
| home | 680 | 1560 | 324 |
| category | 2956 | 4068 | 363 |
| product | 2656 | 3212 | 336 |
| **all** | **2080** | 4068 | **347** (p95 577) |

Home is the honest outlier: its LCP element is the hero PNG, which the browser can start
downloading immediately because it is not behind an XHR. Category and product pages have to wait
for their data first, which is what puts them in band. Median across the mix is 2.08s.

## Verification actually run

- `npm run typecheck` clean across all workspaces; `npm test --workspaces` — 79 tests pass.
- `docker compose build` for all seven images; `docker compose config -q` OK.
- **A 20-session run** against the containerized stack: zero errors, all six browser profiles
  exercised, nine of the ten cities, outcomes 14 abandoned / 3 bounced / 3 completed, median
  session 26s, in-session hard-navigation share ~26%.
- **Completed checkouts on mobile WebKit and Chrome mobile**, e.g. `goto /p/classic-baseball-cap >
  add to cart > click /cart > click /checkout > checkout shipping > checkout payment > place order
  > order completed`.
- **The decline path**, forced by temporarily setting `PAYMENT_DECLINE_RATE=0.9`: the session
  logged `order declined (402) > place order > order declined (402)` — the retry-once behaviour —
  and the rate was restored afterwards.
- `curl` checks: wrong password → **401**, correct password → 200, and catalog list
  p50 **374ms** / p95 **513ms** straight through nginx.
- `make measure` before and after the retune (numbers above).
- Dynatrace-side verification (RUM injection, bot filtering, trace stitching) **cannot be done
  from this machine** — there is no tenant and no OneAgent here. `ops/dynatrace/README.md` is the
  runbook for doing it on the VM, and it lists the four failures that are silent.

## What is left

Nothing in the plan's §10 work-package list. Remaining work is tenant-side: run the runbook on the
VM, confirm sessions and traces land, and re-run `make measure` there — a VM with slower disk and
a real network will not reproduce these numbers exactly, and the LAT_* knobs are the dial.
