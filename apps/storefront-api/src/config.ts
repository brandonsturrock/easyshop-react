/**
 * Environment-derived configuration for storefront-api.
 *
 * Downstream base URLs default to the compose network aliases from
 * `.env.example` (<name>.easyshop.demo — not real hostnames, `.demo` is not a
 * delegated TLD); tests override them by constructing an AppConfig directly
 * (see test/helpers.ts) rather than mutating process.env.
 */
export interface AppConfig {
  port: number;
  catalogServiceUrl: string;
  authServiceUrl: string;
  cartServiceUrl: string;
  checkoutServiceUrl: string;
}

function readUrl(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw && raw.length > 0 ? raw : fallback;
}

export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.STOREFRONT_API_PORT) || 3000,
    catalogServiceUrl: readUrl("CATALOG_SERVICE_URL", "http://catalog.easyshop.demo:3001"),
    authServiceUrl: readUrl("AUTH_SERVICE_URL", "http://auth.easyshop.demo:3002"),
    cartServiceUrl: readUrl("CART_SERVICE_URL", "http://cart.easyshop.demo:3003"),
    checkoutServiceUrl: readUrl("CHECKOUT_SERVICE_URL", "http://checkout.easyshop.demo:3004"),
  };
}
