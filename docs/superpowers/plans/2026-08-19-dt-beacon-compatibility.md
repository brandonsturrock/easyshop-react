# DT Beacon Compatibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix three traffic-generator behaviours that silently drop or delay Dynatrace RUM beacons, causing missing sessions and under-counted actions.

**Architecture:** Three targeted edits to the traffic generator — no new files, no new dependencies. Each change is independent: `waitUntil` affects page load timing, the drain pause affects session teardown, and the throttle removal affects in-session request interception. None of the changes touch beacon URLs, beacon payloads, or Dynatrace configuration.

**Tech Stack:** TypeScript, Playwright, Node.js. Build: `npm run build` in `apps/traffic-generator`. Smoke run: `make traffic-smoke` from repo root.

**Spec:** `docs/BUILD-PLAN.md` §9 (network profiles, browser mix). Analysis recorded in conversation (2026-08-19).

## Global Constraints

- Never filter, intercept, modify, or URL-match beacon traffic — changes must be blind to the `/rb` endpoint.
- Preserve existing env-var names and defaults for all existing knobs.
- New env vars must follow the `TRAFFIC_*` or `NET_*` prefix conventions already in `config.ts`.
- TypeScript strict mode — no `any`, no type assertions without a cast comment.
- `npm run build` must pass with zero errors before any commit.

---

### Task 1: Fix `waitUntil` on hard navigations

**Problem:** `hardNavigate()` uses `waitUntil: "domcontentloaded"`. Dynatrace's OneAgent script initialises its action hooks during the `load` event. When the next user action fires immediately after DCL, DT hasn't yet hooked `fetch`/`XHR`, so those actions are not captured.

**Files:**
- Modify: `apps/traffic-generator/src/steps.ts:43`

**Interfaces:**
- Consumes: nothing new
- Produces: nothing new — internal change to `hardNavigate()`

- [ ] **Step 1: Make the change**

In `apps/traffic-generator/src/steps.ts` line 43, change `"domcontentloaded"` to `"load"`:

```typescript
// Before
await ctx.page.goto(`${ctx.cfg.targetUrl}${path}`, { waitUntil: "domcontentloaded" });

// After
await ctx.page.goto(`${ctx.cfg.targetUrl}${path}`, { waitUntil: "load" });
```

- [ ] **Step 2: Build**

```bash
cd apps/traffic-generator && npm run build
```

Expected: zero TypeScript errors.

- [ ] **Step 3: Smoke run**

```bash
make traffic-smoke
```

Watch stdout. All 8 sessions should complete without `TimeoutError` on `goto`. If sessions start timing out, the `sessionTimeoutMs` (default 180 s) is too tight for `"load"` on the demo host — reduce `NET_LATENCY_MEAN_MS` for local testing (`NET_LATENCY_MEAN_MS=10 make traffic-smoke`).

- [ ] **Step 4: Commit**

```bash
git add apps/traffic-generator/src/steps.ts
git commit -m "fix(traffic): wait for load event before first action so DT hooks are ready"
```

---

### Task 2: Add `beaconDrainMs` config + drain before context close

**Problem:** When `context.close()` is called, any DT beacons queued on the last page are dropped — the context closes before they can POST. Under CDP throttle (Chromium, 71% of sessions) this is especially acute because beacons are already slowed. A short drain pause gives the DT agent time to flush.

**Files:**
- Modify: `apps/traffic-generator/src/config.ts` — add field to `Config` interface and `loadConfig()`
- Modify: `apps/traffic-generator/src/session.ts` — hoist `page` to outer scope, add drain before close

**Interfaces:**
- Produces: `Config.beaconDrainMs: number` — consumed by `session.ts`

- [ ] **Step 1: Add `beaconDrainMs` to the `Config` interface**

In `apps/traffic-generator/src/config.ts`, add one field to the `Config` interface (after `network`, before the closing brace):

```typescript
export interface Config {
  // ... existing fields ...
  network: NetworkProfileConfig;
  /** Milliseconds to wait before closing a browser context, giving the DT agent time to flush queued beacons. */
  beaconDrainMs: number;
}
```

- [ ] **Step 2: Wire the env var in `loadConfig()`**

In `loadConfig()`'s return object (after the `network` block):

```typescript
beaconDrainMs: Math.max(0, Math.trunc(num("TRAFFIC_BEACON_DRAIN_MS", 800))),
```

- [ ] **Step 3: Hoist `page` to outer scope in `session.ts`**

`page` is currently declared with `const` inside the outer `try` block. The outer `finally` can't see it. Hoist it alongside `context`:

```typescript
// Before (around line 82):
let context: BrowserContext | undefined;

// After:
let context: BrowserContext | undefined;
let page: import("playwright").Page | undefined;
```

Then on the line that creates the page (currently `const page = await context.newPage()`), change to an assignment:

```typescript
page = await context.newPage();
```

- [ ] **Step 4: Add drain before `context.close()`**

In the outer `finally` block (currently `session.ts:118-122`), add the drain before `context.close()`:

```typescript
} finally {
  if (page) {
    await page.waitForTimeout(cfg.beaconDrainMs).catch(() => undefined);
  }
  if (context) {
    await context.close().catch(() => undefined);
  }
}
```

- [ ] **Step 5: Build**

```bash
cd apps/traffic-generator && npm run build
```

Expected: zero errors. If TypeScript complains about the `Page` import path, use `import type { Page } from "playwright"` at the top of `session.ts` — it is already imported via `BrowserContext`, so just add `Page` to the existing import.

- [ ] **Step 6: Verify `beaconDrainMs` appears in dry-run log**

```bash
DRY_RUN=true MAX_SESSIONS=2 node apps/traffic-generator/dist/index.js 2>&1 | head -20
```

Expected: process starts and exits cleanly. No errors about unknown config fields.

- [ ] **Step 7: Smoke run**

```bash
TRAFFIC_BEACON_DRAIN_MS=800 make traffic-smoke
```

Eight sessions complete. Each session's total `durationMs` in the JSON log line will be ~800 ms longer than before — that is expected.

- [ ] **Step 8: Commit**

```bash
git add apps/traffic-generator/src/config.ts apps/traffic-generator/src/session.ts
git commit -m "fix(traffic): drain beacon queue before context close to prevent DT data loss"
```

---

### Task 3: Remove route-handler throttling for WebKit and Firefox

**Problem:** `applyThrottle()` installs a `context.route("**/*", ...)` handler for non-Chromium engines. This intercepts every request — including Dynatrace beacon POSTs — and adds the full sampled RTT as a blocking delay. Beacons sent near the end of a session may not resolve before context close.

**Why removal is safe:** The file's own comment (`throttle.ts:8`) states the route fallback "models latency only, not bandwidth — which is the half that matters for LCP." LCP measurement (`measure.ts`) runs only on Chromium via CDP anyway. WebKit/Firefox throttle produces no observable demo benefit and harms DT. Removing it shrinks the function to Chromium-only, matching its actual effect.

**Files:**
- Modify: `apps/traffic-generator/src/throttle.ts`

**Interfaces:**
- `applyThrottle(engine, context, page, conditions)` signature unchanged — callers in `session.ts` require no edits.

- [ ] **Step 1: Remove the non-Chromium branch**

Replace the body of `applyThrottle` in `apps/traffic-generator/src/throttle.ts`. The full function after the edit:

```typescript
export async function applyThrottle(
  engine: Engine,
  context: BrowserContext,
  page: Page,
  conditions: NetworkConditions,
): Promise<void> {
  if (engine !== "chromium") return;

  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: Math.round(conditions.latencyMs),
    downloadThroughput: mbpsToBytesPerSecond(conditions.downlinkMbps),
    uploadThroughput: mbpsToBytesPerSecond(conditions.downlinkMbps / 4),
  });
}
```

Also remove the now-unused `sleep` import from `@easyshop/shared` at the top of the file — TypeScript will error if it stays and the build runs with `noUnusedLocals`.

- [ ] **Step 2: Build**

```bash
cd apps/traffic-generator && npm run build
```

Expected: zero errors.

- [ ] **Step 3: Smoke run**

```bash
make traffic-smoke
```

All 8 sessions complete. WebKit and Firefox sessions (Safari desktop, Safari mobile, Firefox desktop — ~29% of the weighted mix) now run without any route interception.

- [ ] **Step 4: Commit**

```bash
git add apps/traffic-generator/src/throttle.ts
git commit -m "fix(traffic): remove route-handler throttle on WebKit/Firefox — it intercepted DT beacons with no LCP benefit"
```
