/**
 * P9 measurement harness — `npm run measure` / `make measure`.
 *
 * Loads a sample of routes with the SAME browser profiles and the SAME sampled
 * network throttling the generator uses, and reports the two numbers the demo
 * is tuned against (BUILD-PLAN §5.3):
 *
 *   LCP  — largest-contentful-paint, per hard navigation. Target 2000-4000ms.
 *   XHR  — every /api/* request the page made.          Target  300-750ms.
 *
 * Measure, then adjust the LAT_* knobs in .env / the image cache TTL, then
 * measure again. Do not guess.
 */

import { createLogger } from "@easyshop/shared";
import { chromium, firefox, webkit, type Browser, type BrowserType } from "playwright";
import { randomCategorySlug, randomProductSlug } from "./catalog.js";
import { loadConfig } from "./config.js";
import { pickWeighted, sleep } from "./human.js";
import {
  BROWSER_PROFILES,
  GEO_PROFILES,
  deviceDescriptor,
  resolveUserAgent,
  type Engine,
} from "./profiles.js";
import { applyThrottle, sampleNetworkConditions } from "./throttle.js";

const logger = createLogger("measure");
const cfg = loadConfig();

const BROWSER_TYPES: Record<Engine, BrowserType> = { chromium, firefox, webkit };
const ITERATIONS = Number(process.env.MEASURE_ITERATIONS ?? 12);

interface Sample {
  route: string;
  profile: string;
  lcpMs: number | undefined;
  xhrMs: number[];
}

interface PageTimings {
  lcp: number | undefined;
  xhr: { name: string; duration: number }[];
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return Math.round(sorted[index]!);
}

/** One hard navigation, then read what the browser itself recorded. */
async function measureRoute(browser: Browser, engine: Engine, route: string): Promise<Sample> {
  const profile = pickWeighted(BROWSER_PROFILES.filter((p) => p.engine === engine));
  const geo = pickWeighted(GEO_PROFILES);
  const network = sampleNetworkConditions(cfg.network);

  const context = await browser.newContext({
    ...deviceDescriptor(profile),
    ...(profile.viewport ? { viewport: profile.viewport } : {}),
    userAgent: resolveUserAgent(profile, browser.version()),
    locale: geo.locale,
    timezoneId: geo.timezoneId,
  });
  // LCP is only exposed through a PerformanceObserver, and only if the observer
  // is registered before the entry fires — hence an init script, not an
  // after-the-fact getEntriesByType() call.
  await context.addInitScript(() => {
    (window as unknown as { __lcp?: number }).__lcp = undefined;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        (window as unknown as { __lcp?: number }).__lcp = entry.startTime;
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  const page = await context.newPage();
  await applyThrottle(engine, context, page, network);

  try {
    await page.goto(`${cfg.targetUrl}${route}`, { waitUntil: "load", timeout: 60_000 });
    // Give the above-the-fold XHR and the hero image time to finish.
    await sleep(4000);

    const timings = await page.evaluate<PageTimings>(() => {
      const lcp = (window as unknown as { __lcp?: number }).__lcp;
      const xhr = performance
        .getEntriesByType("resource")
        .filter((entry) => entry.name.includes("/api/"))
        .map((entry) => ({ name: new URL(entry.name).pathname, duration: entry.duration }));
      return { lcp, xhr };
    });

    return {
      route,
      profile: profile.label,
      lcpMs: timings.lcp === undefined ? undefined : Math.round(timings.lcp),
      xhrMs: timings.xhr.map((entry) => Math.round(entry.duration)),
    };
  } finally {
    await context.close().catch(() => undefined);
  }
}

async function main(): Promise<void> {
  // WebKit does not implement the LCP API at all, and Firefox only reports it
  // behind a flag — Chromium is the only engine that can answer this question.
  const engine: Engine = "chromium";
  const browser = await BROWSER_TYPES[engine].launch({ headless: cfg.headless });

  const routes: string[] = [];
  for (let i = 0; i < ITERATIONS; i++) {
    routes.push(i % 3 === 0 ? "/" : i % 3 === 1 ? `/c/${randomCategorySlug()}` : `/p/${randomProductSlug()}`);
  }

  const samples: Sample[] = [];
  for (const route of routes) {
    try {
      const sample = await measureRoute(browser, engine, route);
      samples.push(sample);
      logger.info("sample", {
        route: sample.route,
        profile: sample.profile,
        lcpMs: sample.lcpMs,
        xhrMs: sample.xhrMs,
      });
    } catch (err) {
      logger.warn("sample failed", { route, error: (err as Error).message });
    }
  }

  await browser.close();

  const lcps = samples.map((s) => s.lcpMs).filter((v): v is number => typeof v === "number");
  const xhrs = samples.flatMap((s) => s.xhrMs);

  // LCP is strongly bimodal by route: the home hero is a static image the
  // browser can start immediately, while a category tile or a product photo
  // cannot start until its XHR has returned. Report both or the median lies.
  for (const [kind, match] of [
    ["home", (route: string) => route === "/"],
    ["category", (route: string) => route.startsWith("/c/")],
    ["product", (route: string) => route.startsWith("/p/")],
  ] as [string, (route: string) => boolean][]) {
    const group = samples.filter((sample) => match(sample.route));
    const groupLcps = group
      .map((sample) => sample.lcpMs)
      .filter((value): value is number => typeof value === "number");
    logger.info("result by route", {
      route: kind,
      samples: group.length,
      lcpP50: percentile(groupLcps, 0.5),
      lcpP95: percentile(groupLcps, 0.95),
      xhrP50: percentile(group.flatMap((sample) => sample.xhrMs), 0.5),
    });
  }

  logger.info("result", {
    samples: samples.length,
    lcp: {
      p50: percentile(lcps, 0.5),
      p75: percentile(lcps, 0.75),
      p95: percentile(lcps, 0.95),
      targetMs: "2000-4000",
    },
    xhr: {
      count: xhrs.length,
      p50: percentile(xhrs, 0.5),
      p75: percentile(xhrs, 0.75),
      p95: percentile(xhrs, 0.95),
      targetMs: "300-750",
    },
  });
}

main().catch((err: unknown) => {
  logger.error("fatal", { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
