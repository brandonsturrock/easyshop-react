/**
 * Per-session network throttling — BUILD-PLAN §9.
 *
 * Conditions are sampled ONCE per session (a real user has one connection),
 * then applied for the whole session via CDP Network.emulateNetworkConditions,
 * which shapes both bandwidth and latency.
 *
 * Chromium only. WebKit and Firefox have no CDP, and the route-handler fallback
 * that used to stand in for them was removed: it modelled latency but not
 * bandwidth — the half that matters for LCP — and LCP is measured on Chromium
 * anyway (measure.ts). What it did do was intercept every request in the
 * session, delaying Dynatrace beacons past context close and losing them.
 */

import type { BrowserContext, Page } from "playwright";
import type { NetworkProfileConfig } from "./config.js";
import { sampleNormal } from "./human.js";
import type { Engine } from "./profiles.js";

export interface NetworkConditions {
  downlinkMbps: number;
  latencyMs: number;
}

export function sampleNetworkConditions(cfg: NetworkProfileConfig): NetworkConditions {
  return {
    downlinkMbps: sampleNormal(
      cfg.downlinkMeanMbps,
      cfg.downlinkStdDevMbps,
      cfg.downlinkMinMbps,
      cfg.downlinkMaxMbps,
    ),
    latencyMs: sampleNormal(
      cfg.latencyMeanMs,
      cfg.latencyStdDevMs,
      cfg.latencyMinMs,
      cfg.latencyMaxMs,
    ),
  };
}

function mbpsToBytesPerSecond(mbps: number): number {
  return (mbps * 1_000_000) / 8;
}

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
    // Consumer connections are asymmetric; a quarter of downlink is typical.
    uploadThroughput: mbpsToBytesPerSecond(conditions.downlinkMbps / 4),
  });
}
