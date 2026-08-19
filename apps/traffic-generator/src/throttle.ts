/**
 * Per-session network throttling — BUILD-PLAN §9.
 *
 * Conditions are sampled ONCE per session (a real user has one connection),
 * then applied for the whole session:
 *
 *   chromium  -> CDP Network.emulateNetworkConditions (real bandwidth shaping)
 *   webkit    -> no CDP; a context route handler awaits the sampled RTT
 *   firefox      before continuing each request
 *
 * The route fallback models latency only, not bandwidth — which is the half
 * that matters for the LCP target, since the images are what make LCP slow.
 */

import { sleep } from "@easyshop/shared";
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
  if (engine === "chromium") {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: Math.round(conditions.latencyMs),
      downloadThroughput: mbpsToBytesPerSecond(conditions.downlinkMbps),
      // Consumer connections are asymmetric; a quarter of downlink is typical.
      uploadThroughput: mbpsToBytesPerSecond(conditions.downlinkMbps / 4),
    });
    return;
  }

  // WebKit / Firefox: delay each request by the sampled round trip. The handler
  // must never throw — an aborted context during teardown would otherwise
  // reject and kill the session.
  await context.route("**/*", async (route) => {
    await sleep(conditions.latencyMs);
    try {
      await route.continue();
    } catch {
      /* context closed mid-flight */
    }
  });
}
