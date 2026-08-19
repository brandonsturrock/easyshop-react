/**
 * Every knob the generator has, read once at startup from the environment.
 * Defaults here match .env.example — the container runs correctly with no
 * environment at all.
 */

export type PersonaId =
  | "bouncer"
  | "browser"
  | "searcher"
  | "cartAbandoner"
  | "checkoutAbandoner"
  | "guestConverter"
  | "memberConverter"
  | "returningMember";

export const PERSONA_IDS: PersonaId[] = [
  "bouncer",
  "browser",
  "searcher",
  "cartAbandoner",
  "checkoutAbandoner",
  "guestConverter",
  "memberConverter",
  "returningMember",
];

const DEFAULT_PERSONA_WEIGHTS: Record<PersonaId, number> = {
  bouncer: 0.15,
  browser: 0.22,
  searcher: 0.15,
  cartAbandoner: 0.18,
  checkoutAbandoner: 0.08,
  guestConverter: 0.1,
  memberConverter: 0.08,
  returningMember: 0.04,
};

export interface NetworkProfileConfig {
  downlinkMeanMbps: number;
  downlinkStdDevMbps: number;
  downlinkMinMbps: number;
  downlinkMaxMbps: number;
  latencyMeanMs: number;
  latencyStdDevMs: number;
  latencyMinMs: number;
  latencyMaxMs: number;
}

export interface DiurnalConfig {
  enabled: boolean;
  peakHour: number;
  min: number;
  max: number;
}

export interface ThinkTimeConfig {
  medianMs: number;
  /** Sigma of the underlying normal, in log space. 0.65 gives the occasional 10s+ pause. */
  sigma: number;
  minMs: number;
  maxMs: number;
}

export interface Config {
  targetUrl: string;
  concurrentSessions: number;
  sessionsPerHour: number;
  personaWeights: Record<PersonaId, number>;
  headless: boolean;
  dryRun: boolean;
  /** 0 = run forever. Any other value stops the process after N sessions (used by `make traffic-smoke`). */
  maxSessions: number;
  wrongPasswordRate: number;
  hardNavRate: number;
  demoPassword: string;
  sessionTimeoutMs: number;
  actionTimeoutMs: number;
  think: ThinkTimeConfig;
  diurnal: DiurnalConfig;
  network: NetworkProfileConfig;
  /** Milliseconds to wait before closing a browser context, giving the DT agent time to flush queued beacons. */
  beaconDrainMs: number;
}

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  return /^(1|true|yes|on)$/i.test(raw.trim());
}

function str(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw === undefined || raw.trim() === "" ? fallback : raw.trim();
}

/**
 * PERSONA_WEIGHTS_JSON REPLACES the mix: only the personas listed in it are
 * used, so `{"guestConverter":1}` really means "nothing but converters". A
 * missing, empty or unparsable value falls back to the plan's mix rather than
 * killing the container — the demo keeps running.
 */
function personaWeights(): Record<PersonaId, number> {
  const raw = process.env.PERSONA_WEIGHTS_JSON;
  if (raw === undefined || raw.trim() === "") return { ...DEFAULT_PERSONA_WEIGHTS };

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const weights = Object.fromEntries(PERSONA_IDS.map((id) => [id, 0])) as Record<PersonaId, number>;
    for (const id of PERSONA_IDS) {
      const value = parsed[id];
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
        weights[id] = value;
      }
    }
    const total = PERSONA_IDS.reduce((sum, id) => sum + weights[id], 0);
    return total > 0 ? weights : { ...DEFAULT_PERSONA_WEIGHTS };
  } catch {
    return { ...DEFAULT_PERSONA_WEIGHTS };
  }
}

export function loadConfig(): Config {
  return {
    targetUrl: str("TARGET_URL", "http://easyshop.demo").replace(/\/+$/, ""),
    concurrentSessions: Math.max(1, Math.trunc(num("CONCURRENT_SESSIONS", 4))),
    sessionsPerHour: Math.max(1, num("SESSIONS_PER_HOUR", 120)),
    personaWeights: personaWeights(),
    headless: bool("HEADLESS", true),
    dryRun: bool("DRY_RUN", false),
    maxSessions: Math.max(0, Math.trunc(num("MAX_SESSIONS", 0))),
    wrongPasswordRate: num("TRAFFIC_WRONG_PASSWORD_RATE", 0.08),
    hardNavRate: num("TRAFFIC_HARD_NAV_RATE", 0.25),
    demoPassword: str("AUTH_DEMO_PASSWORD", "easyshop"),
    sessionTimeoutMs: num("TRAFFIC_SESSION_TIMEOUT_MS", 180_000),
    actionTimeoutMs: num("TRAFFIC_ACTION_TIMEOUT_MS", 20_000),
    think: {
      medianMs: num("TRAFFIC_THINK_MEDIAN_MS", 2500),
      sigma: num("TRAFFIC_THINK_SIGMA", 0.65),
      minMs: num("TRAFFIC_THINK_MIN_MS", 400),
      maxMs: num("TRAFFIC_THINK_MAX_MS", 15_000),
    },
    diurnal: {
      enabled: bool("TRAFFIC_DIURNAL", true),
      peakHour: num("TRAFFIC_DIURNAL_PEAK_HOUR", 14),
      min: num("TRAFFIC_DIURNAL_MIN", 0.25),
      max: num("TRAFFIC_DIURNAL_MAX", 1.75),
    },
    network: {
      downlinkMeanMbps: num("NET_DOWNLINK_MEAN_MBPS", 12),
      downlinkStdDevMbps: num("NET_DOWNLINK_STDDEV_MBPS", 5),
      downlinkMinMbps: num("NET_DOWNLINK_MIN_MBPS", 1.5),
      downlinkMaxMbps: num("NET_DOWNLINK_MAX_MBPS", 50),
      latencyMeanMs: num("NET_LATENCY_MEAN_MS", 45),
      latencyStdDevMs: num("NET_LATENCY_STDDEV_MS", 25),
      latencyMinMs: num("NET_LATENCY_MIN_MS", 8),
      latencyMaxMs: num("NET_LATENCY_MAX_MS", 180),
    },
    beaconDrainMs: Math.max(0, Math.trunc(num("TRAFFIC_BEACON_DRAIN_MS", 800))),
  };
}

/**
 * Hour-of-day multiplier on the arrival rate: a cosine that peaks at
 * `peakHour` and troughs 12 hours later (04:00 for the default peak of 14:00),
 * so the tenant shows a believable daily curve instead of a flat line.
 */
export function diurnalMultiplier(cfg: DiurnalConfig, date = new Date()): number {
  if (!cfg.enabled) return 1;
  const hour = date.getHours() + date.getMinutes() / 60;
  const phase = ((hour - cfg.peakHour) / 24) * 2 * Math.PI;
  const unit = (Math.cos(phase) + 1) / 2; // 1 at the peak hour, 0 twelve hours later
  return cfg.min + unit * (cfg.max - cfg.min);
}
