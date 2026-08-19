/**
 * Browser / device / geo profiles — BUILD-PLAN §9.
 *
 * THE USER AGENT IS LOAD-BEARING. Playwright's own Chromium UA contains
 * "HeadlessChrome"; Dynatrace RUM drops known bot user agents, so a session
 * with the default UA is silently discarded and the demo produces no RUM data
 * at all. Every context below sets an explicit, real-world UA.
 *
 * The version numbers are not hard-coded into the strings: `%CHROME%`,
 * `%FIREFOX%` and `%SAFARI%` are filled in at launch from the version of the
 * browser Playwright actually started (see `resolveUserAgent`). Upgrading
 * Playwright therefore refreshes the UA automatically. The FALLBACK_VERSIONS
 * below are only used if a browser reports something unparsable, and are the
 * one place to bump by hand.
 */

import { devices } from "playwright";

export type Engine = "chromium" | "firefox" | "webkit";

export const FALLBACK_VERSIONS: Record<Engine, string> = {
  chromium: "141.0.0.0",
  firefox: "144.0",
  webkit: "18.6",
};

export interface BrowserProfile {
  id: string;
  /** Human label used in the session log line. */
  label: string;
  engine: Engine;
  weight: number;
  /** Playwright device descriptor name, for the mobile profiles. */
  device?: "Pixel 7" | "iPhone 14";
  viewport?: { width: number; height: number };
  userAgentTemplate: string;
}

export const BROWSER_PROFILES: BrowserProfile[] = [
  {
    id: "chrome-desktop",
    label: "Chrome desktop",
    engine: "chromium",
    weight: 0.34,
    viewport: { width: 1920, height: 1080 },
    userAgentTemplate:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/%CHROME% Safari/537.36",
  },
  {
    id: "edge-desktop",
    label: "Edge desktop",
    engine: "chromium",
    weight: 0.12,
    viewport: { width: 1536, height: 864 },
    userAgentTemplate:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/%CHROME% Safari/537.36 Edg/%CHROME%",
  },
  {
    id: "safari-desktop",
    label: "Safari desktop",
    engine: "webkit",
    weight: 0.09,
    viewport: { width: 1440, height: 900 },
    userAgentTemplate:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/%SAFARI% Safari/605.1.15",
  },
  {
    id: "firefox-desktop",
    label: "Firefox desktop",
    engine: "firefox",
    weight: 0.05,
    viewport: { width: 1600, height: 900 },
    userAgentTemplate:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:%FIREFOX%) Gecko/20100101 Firefox/%FIREFOX%",
  },
  {
    id: "chrome-mobile",
    label: "Chrome mobile (Pixel 7)",
    engine: "chromium",
    weight: 0.25,
    device: "Pixel 7",
    userAgentTemplate:
      "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/%CHROME% Mobile Safari/537.36",
  },
  {
    id: "safari-mobile",
    label: "Safari mobile (iPhone 14)",
    engine: "webkit",
    weight: 0.15,
    device: "iPhone 14",
    userAgentTemplate:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/%SAFARI% Mobile/15E148 Safari/604.1",
  },
];

export interface GeoProfile {
  city: string;
  locale: string;
  timezoneId: string;
  latitude: number;
  longitude: number;
  weight: number;
}

/** US + EU spread so the RUM geo map is not a single dot. */
export const GEO_PROFILES: GeoProfile[] = [
  { city: "New York", locale: "en-US", timezoneId: "America/New_York", latitude: 40.7128, longitude: -74.006, weight: 0.16 },
  { city: "Chicago", locale: "en-US", timezoneId: "America/Chicago", latitude: 41.8781, longitude: -87.6298, weight: 0.1 },
  { city: "Austin", locale: "en-US", timezoneId: "America/Chicago", latitude: 30.2672, longitude: -97.7431, weight: 0.08 },
  { city: "Denver", locale: "en-US", timezoneId: "America/Denver", latitude: 39.7392, longitude: -104.9903, weight: 0.06 },
  { city: "San Francisco", locale: "en-US", timezoneId: "America/Los_Angeles", latitude: 37.7749, longitude: -122.4194, weight: 0.14 },
  { city: "London", locale: "en-GB", timezoneId: "Europe/London", latitude: 51.5072, longitude: -0.1276, weight: 0.14 },
  { city: "Berlin", locale: "de-DE", timezoneId: "Europe/Berlin", latitude: 52.52, longitude: 13.405, weight: 0.1 },
  { city: "Paris", locale: "fr-FR", timezoneId: "Europe/Paris", latitude: 48.8566, longitude: 2.3522, weight: 0.08 },
  { city: "Amsterdam", locale: "nl-NL", timezoneId: "Europe/Amsterdam", latitude: 52.3676, longitude: 4.9041, weight: 0.07 },
  { city: "Stockholm", locale: "sv-SE", timezoneId: "Europe/Stockholm", latitude: 59.3293, longitude: 18.0686, weight: 0.07 },
];

/**
 * Turns "141.0.7390.37" into the "141.0.0.0" form real Chrome reports, "144.0.1"
 * into "144.0", and leaves a Safari "18.6" alone. Anything unrecognizable falls
 * back to the pinned constant above.
 */
export function normalizeVersion(engine: Engine, raw: string | undefined): string {
  const fallback = FALLBACK_VERSIONS[engine];
  if (!raw) return fallback;
  const match = /^(\d+)(?:\.(\d+))?/.exec(raw.trim());
  if (!match) return fallback;

  const major = match[1];
  const minor = match[2] ?? "0";
  if (engine === "chromium") return `${major}.0.0.0`;
  if (engine === "firefox") return `${major}.0`;
  return `${major}.${minor}`;
}

export function resolveUserAgent(profile: BrowserProfile, browserVersion: string | undefined): string {
  const version = normalizeVersion(profile.engine, browserVersion);
  return profile.userAgentTemplate
    .replace(/%CHROME%/g, version)
    .replace(/%FIREFOX%/g, version)
    .replace(/%SAFARI%/g, version);
}

/** Device descriptor for a mobile profile: viewport, scale factor, touch, isMobile. */
export function deviceDescriptor(profile: BrowserProfile): Record<string, unknown> {
  if (!profile.device) return {};
  const descriptor = devices[profile.device];
  if (!descriptor) return {};
  // userAgent is deliberately dropped — resolveUserAgent() owns it.
  const { userAgent: _ignored, defaultBrowserType: _engine, ...rest } = descriptor;
  return rest as Record<string, unknown>;
}
