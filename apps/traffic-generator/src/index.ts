/**
 * EasyShop traffic generator — BUILD-PLAN §9.
 *
 * Poisson arrivals scaled by an hour-of-day multiplier, capped by
 * CONCURRENT_SESSIONS, each arrival a real browser session driven through the
 * real SPA. One JSON line per finished session; a failed session is logged and
 * the loop continues — the container never dies on one bad shopper.
 */

import { createLogger } from "@easyshop/shared";
import { chromium, firefox, webkit, type Browser, type BrowserType } from "playwright";
import { diurnalMultiplier, loadConfig, type Config } from "./config.js";
import { sleep } from "./human.js";
import { planSession, runSession, type SessionRecord } from "./session.js";
import type { Engine } from "./profiles.js";

const logger = createLogger("traffic-generator");
const cfg = loadConfig();

const BROWSER_TYPES: Record<Engine, BrowserType> = { chromium, firefox, webkit };

let stopping = false;
let wakeUp: (() => void) | undefined;

/** Sleep that SIGTERM can cut short, so shutdown is not stuck behind an arrival. */
function interruptibleSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      wakeUp = undefined;
      resolve();
    }, ms);
    wakeUp = () => {
      clearTimeout(timer);
      wakeUp = undefined;
      resolve();
    };
  });
}

// ── Browser pool ────────────────────────────────────────────────────────────
// One browser process per engine, shared by every session. Contexts (not
// browsers) are what isolate sessions.

const browsers = new Map<Engine, Promise<Browser>>();

function browserFor(engine: Engine): Promise<Browser> {
  const existing = browsers.get(engine);
  if (existing) return existing;

  const launched = BROWSER_TYPES[engine]
    .launch({ headless: cfg.headless })
    .then((browser) => {
      logger.info("browser launched", { engine, version: browser.version() });
      return browser;
    })
    .catch((err: unknown) => {
      browsers.delete(engine);
      throw err;
    });

  browsers.set(engine, launched);
  return launched;
}

async function closeBrowsers(): Promise<void> {
  for (const [engine, pending] of browsers) {
    try {
      const browser = await pending;
      await browser.close();
    } catch (err) {
      logger.warn("browser close failed", { engine, error: (err as Error).message });
    }
  }
  browsers.clear();
}

// ── Arrivals ────────────────────────────────────────────────────────────────

/**
 * Exponential inter-arrival gap — the defining property of a Poisson process.
 * The rate is SESSIONS_PER_HOUR scaled by the current diurnal multiplier.
 */
function nextArrivalDelayMs(config: Config): number {
  const perHour = Math.max(0.01, config.sessionsPerHour * diurnalMultiplier(config.diurnal));
  const perMs = perHour / 3_600_000;
  const u = Math.max(Number.EPSILON, Math.random());
  return Math.min(15 * 60_000, -Math.log(u) / perMs);
}

async function waitForTarget(config: Config): Promise<void> {
  const url = `${config.targetUrl}/health`;
  for (let attempt = 1; attempt <= 60; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        logger.info("target ready", { url });
        return;
      }
    } catch {
      /* not up yet */
    }
    await sleep(2000);
  }
  logger.warn("target never became healthy; starting anyway", { url });
}

// ── Main loop ───────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  logger.info("traffic generator starting", {
    targetUrl: cfg.targetUrl,
    concurrentSessions: cfg.concurrentSessions,
    sessionsPerHour: cfg.sessionsPerHour,
    maxSessions: cfg.maxSessions === 0 ? "unlimited" : cfg.maxSessions,
    headless: cfg.headless,
    dryRun: cfg.dryRun,
    diurnal: cfg.diurnal.enabled,
  });

  if (!cfg.dryRun) {
    await waitForTarget(cfg);
  }

  const active = new Set<Promise<void>>();
  let started = 0;
  let skipped = 0;
  const outcomes = new Map<string, number>();

  while (!stopping && (cfg.maxSessions === 0 || started < cfg.maxSessions)) {
    // The first session starts immediately; later ones wait out the gap.
    if (started > 0) {
      await interruptibleSleep(nextArrivalDelayMs(cfg));
    }
    if (stopping) break;

    if (active.size >= cfg.concurrentSessions) {
      skipped += 1;
      // Backpressure is normal at high SESSIONS_PER_HOUR; log the first one and
      // then every 25th, so a long demo run does not drown in warnings.
      if (skipped === 1 || skipped % 25 === 0) {
        logger.warn("arrival skipped, at capacity", { active: active.size, skipped });
      }
      continue;
    }

    started += 1;
    const sessionId = `s-${Date.now().toString(36)}-${started}`;

    const task = (cfg.dryRun ? planSession(sessionId, cfg) : runSession(sessionId, cfg, browserFor))
      .then((record: SessionRecord) => {
        outcomes.set(record.outcome, (outcomes.get(record.outcome) ?? 0) + 1);
        if (record.userAgent.includes("Headless")) {
          // Would be silently dropped by Dynatrace RUM bot filtering.
          logger.warn("headless user agent leaked into a session", { sessionId });
        }
        logger.info("session", { ...record });
      })
      .catch((err: unknown) => {
        // runSession already swallows flow errors; this is the last net.
        logger.error("session crashed", { sessionId, error: (err as Error).message });
      })
      .finally(() => {
        active.delete(task);
      });

    active.add(task);
  }

  logger.info("draining", { active: active.size, started, skipped });
  await Promise.allSettled([...active]);
  await closeBrowsers();

  logger.info("traffic generator stopped", {
    started,
    skipped,
    outcomes: Object.fromEntries(outcomes),
  });
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    logger.info("shutdown signal", { signal });
    wakeUp?.();
  });
}

main().catch(async (err: unknown) => {
  logger.error("fatal", { error: err instanceof Error ? err.message : String(err) });
  await closeBrowsers();
  process.exit(1);
});
