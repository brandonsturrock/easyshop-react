/**
 * Environment-derived configuration for storefront-api.
 *
 * Downstream base URLs default to the container DNS names from
 * `.env.example`; tests override them by constructing an AppConfig
 * directly (see test/helpers.ts) rather than mutating process.env.
 */
export interface AppConfig {
    port: number;
    catalogServiceUrl: string;
    authServiceUrl: string;
    cartServiceUrl: string;
    checkoutServiceUrl: string;
}
export declare function loadConfig(): AppConfig;
