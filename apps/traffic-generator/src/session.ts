/**
 * One shopper session: one browser context, one persona flow, one JSON log
 * line. Browsers are shared across sessions (launching Chromium per session
 * would dominate the runtime); contexts are not — each session gets a clean
 * profile, cookie jar and localStorage, which is what makes it a distinct RUM
 * session.
 */

import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";
import type { Config, PersonaId } from "./config.js";
import { pickWeighted, pickWeightedKey, sleep } from "./human.js";
import { PERSONA_FLOWS, type SessionOutcome } from "./personas.js";
import {
  BROWSER_PROFILES,
  GEO_PROFILES,
  deviceDescriptor,
  resolveUserAgent,
  type BrowserProfile,
  type Engine,
} from "./profiles.js";
import { createCtx } from "./steps.js";
import { applyThrottle, sampleNetworkConditions } from "./throttle.js";

export interface SessionRecord {
  sessionId: string;
  persona: PersonaId;
  profile: string;
  engine: Engine;
  city: string;
  locale: string;
  userAgent: string;
  downlinkMbps: number;
  latencyMs: number;
  durationMs: number;
  steps: number;
  stepList: string[];
  hardNavs: number;
  softNavs: number;
  outcome: SessionOutcome;
  error?: string;
}

export type BrowserProvider = (engine: Engine) => Promise<Browser>;

class SessionTimeout extends Error {
  constructor(ms: number) {
    super(`session exceeded ${ms}ms`);
    this.name = "SessionTimeout";
  }
}

function contextOptions(
  profile: BrowserProfile,
  userAgent: string,
  geo: (typeof GEO_PROFILES)[number],
): BrowserContextOptions {
  return {
    ...(deviceDescriptor(profile) as BrowserContextOptions),
    ...(profile.viewport ? { viewport: profile.viewport } : {}),
    userAgent,
    locale: geo.locale,
    timezoneId: geo.timezoneId,
    geolocation: { latitude: geo.latitude, longitude: geo.longitude },
    permissions: ["geolocation"],
  };
}

export async function runSession(
  sessionId: string,
  cfg: Config,
  browserFor: BrowserProvider,
): Promise<SessionRecord> {
  const persona = pickWeightedKey(cfg.personaWeights);
  const profile = pickWeighted(BROWSER_PROFILES);
  const geo = pickWeighted(GEO_PROFILES);
  const network = sampleNetworkConditions(cfg.network);
  const startedAt = Date.now();

  const browser = await browserFor(profile.engine);
  const userAgent = resolveUserAgent(profile, browser.version());

  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let outcome: SessionOutcome = "failed";
  let error: string | undefined;
  let steps: string[] = [];
  let hardNavs = 0;
  let softNavs = 0;

  try {
    context = await browser.newContext(contextOptions(profile, userAgent, geo));
    context.setDefaultTimeout(cfg.actionTimeoutMs);
    context.setDefaultNavigationTimeout(Math.max(cfg.actionTimeoutMs, 45_000));

    page = await context.newPage();
    await applyThrottle(profile.engine, context, page, network);

    const ctx = createCtx(page, cfg);
    const flow = PERSONA_FLOWS[persona];

    // The timeout only rejects the race; the finally block below closes the
    // context, which is what actually stops the flow.
    let timer: NodeJS.Timeout | undefined;
    const guard = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new SessionTimeout(cfg.sessionTimeoutMs)), cfg.sessionTimeoutMs);
    });

    try {
      outcome = await Promise.race([flow(ctx), guard]);
    } finally {
      if (timer) clearTimeout(timer);
      steps = ctx.steps;
      hardNavs = ctx.hardNavs;
      softNavs = ctx.softNavs;
    }
  } catch (err) {
    outcome = "failed";
    error = err instanceof Error ? err.message : String(err);
  } finally {
    // Closing the context drops any beacons the DT agent still has queued on
    // the page. Pause first so it can flush them.
    if (page) {
      await page.waitForTimeout(cfg.beaconDrainMs).catch(() => undefined);
    }
    if (context) {
      await context.close().catch(() => undefined);
    }
  }

  return {
    sessionId,
    persona,
    profile: profile.label,
    engine: profile.engine,
    city: geo.city,
    locale: geo.locale,
    userAgent,
    downlinkMbps: Math.round(network.downlinkMbps * 10) / 10,
    latencyMs: Math.round(network.latencyMs),
    durationMs: Date.now() - startedAt,
    steps: steps.length,
    stepList: steps,
    hardNavs,
    softNavs,
    outcome,
    error,
  };
}

/** DRY_RUN: pick everything a real session would, touch no browser. */
export async function planSession(sessionId: string, cfg: Config): Promise<SessionRecord> {
  const persona = pickWeightedKey(cfg.personaWeights);
  const profile = pickWeighted(BROWSER_PROFILES);
  const geo = pickWeighted(GEO_PROFILES);
  const network = sampleNetworkConditions(cfg.network);
  await sleep(0);

  return {
    sessionId,
    persona,
    profile: profile.label,
    engine: profile.engine,
    city: geo.city,
    locale: geo.locale,
    userAgent: resolveUserAgent(profile, undefined),
    downlinkMbps: Math.round(network.downlinkMbps * 10) / 10,
    latencyMs: Math.round(network.latencyMs),
    durationMs: 0,
    steps: 0,
    stepList: [],
    hardNavs: 0,
    softNavs: 0,
    outcome: "abandoned",
  };
}
