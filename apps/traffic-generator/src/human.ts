/**
 * Human-shaped randomness: weighted choice, lognormal think time, real
 * scrolling. Nothing here knows about EasyShop.
 */

import { normalDelay, sleep } from "@easyshop/shared";
import type { Page } from "playwright";
import type { ThinkTimeConfig } from "./config.js";

export { sleep };

/** Standard normal sample (Box-Muller), unclamped. */
function standardNormal(): number {
  const u1 = Math.max(Number.EPSILON, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function pickWeighted<T extends { weight: number }>(items: T[]): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1]!;
}

export function pickWeightedKey<K extends string>(weights: Record<K, number>): K {
  const keys = Object.keys(weights) as K[];
  const total = keys.reduce((sum, key) => sum + weights[key], 0);
  let roll = Math.random() * total;
  for (const key of keys) {
    roll -= weights[key];
    if (roll <= 0) return key;
  }
  return keys[keys.length - 1]!;
}

export function pickOne<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

export function chance(probability: number): boolean {
  return Math.random() < probability;
}

export function randomInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

export function sampleNormal(mean: number, stdDev: number, min: number, max: number): number {
  return normalDelay(mean, stdDev, min, max);
}

/**
 * Lognormal think time: most pauses land near the median, with a long right
 * tail that produces the occasional 10s+ "went to make coffee" pause.
 */
export function thinkTimeMs(cfg: ThinkTimeConfig): number {
  const sample = Math.exp(Math.log(cfg.medianMs) + standardNormal() * cfg.sigma);
  return Math.min(cfg.maxMs, Math.max(cfg.minMs, Math.round(sample)));
}

export async function think(cfg: ThinkTimeConfig, factor = 1): Promise<void> {
  await sleep(Math.round(thinkTimeMs(cfg) * factor));
}

/**
 * Scrolls the way a person reads a page.
 *
 * Mobile WebKit has no wheel ("Mouse wheel is not supported in mobile WebKit"),
 * so the first failure per page switches that page to a scripted scroll for the
 * rest of the session. Both paths move the viewport for real, which is what
 * lazy images and RUM scroll depth react to.
 */
const noWheel = new WeakSet<Page>();

async function scrollBy(page: Page, delta: number): Promise<void> {
  if (!noWheel.has(page)) {
    try {
      await page.mouse.wheel(0, delta);
      return;
    } catch {
      noWheel.add(page);
    }
  }
  await page.evaluate((by) => window.scrollBy({ top: by, behavior: "smooth" }), delta);
}

export async function scroll(page: Page, steps = randomInt(2, 6)): Promise<void> {
  for (let i = 0; i < steps; i++) {
    await scrollBy(page, randomInt(280, 900));
    await sleep(randomInt(180, 900));
  }
}

/** Scrolls back toward the top, e.g. before clicking the header. */
export async function scrollUp(page: Page, steps = randomInt(2, 4)): Promise<void> {
  for (let i = 0; i < steps; i++) {
    await scrollBy(page, -randomInt(400, 1200));
    await sleep(randomInt(120, 400));
  }
}
