"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadConfig = loadConfig;
function readUrl(name, fallback) {
    const raw = process.env[name];
    return raw && raw.length > 0 ? raw : fallback;
}
function loadConfig() {
    return {
        port: Number(process.env.STOREFRONT_API_PORT) || 3000,
        catalogServiceUrl: readUrl("CATALOG_SERVICE_URL", "http://catalog-service:3001"),
        authServiceUrl: readUrl("AUTH_SERVICE_URL", "http://auth-service:3002"),
        cartServiceUrl: readUrl("CART_SERVICE_URL", "http://cart-service:3003"),
        checkoutServiceUrl: readUrl("CHECKOUT_SERVICE_URL", "http://checkout-service:3004"),
    };
}
//# sourceMappingURL=config.js.map