/**
 * The ONLY Dynatrace-aware code in the SPA (BUILD-PLAN §10 rule 4).
 *
 * When RUM is injected by OneAgent at the nginx edge, `dtrum` exists on the
 * page and we tag the session with the shopper's email so RUM sessions can be
 * filtered by user. With no OneAgent present this is a no-op — nothing is
 * imported, nothing is bundled, no APM SDK is a dependency.
 */
interface Dtrum {
  identifyUser?: (userId: string) => void;
}

declare global {
  interface Window {
    dtrum?: Dtrum;
  }
}

export function identifyUser(email: string): void {
  if (typeof window.dtrum !== "undefined" && typeof window.dtrum.identifyUser === "function") {
    window.dtrum.identifyUser(email);
  }
}
