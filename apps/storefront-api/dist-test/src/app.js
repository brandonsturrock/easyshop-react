"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const shared_1 = require("@easyshop/shared");
const config_js_1 = require("./config.js");
const errors_js_1 = require("./errors.js");
const health_js_1 = require("./routes/health.js");
const home_js_1 = require("./routes/home.js");
const categories_js_1 = require("./routes/categories.js");
const products_js_1 = require("./routes/products.js");
const search_js_1 = require("./routes/search.js");
const cart_js_1 = require("./routes/cart.js");
const auth_js_1 = require("./routes/auth.js");
const checkout_js_1 = require("./routes/checkout.js");
/**
 * Builds the Express app. `config` defaults to env-derived values
 * (`loadConfig()`); tests pass an explicit config pointing at local stub
 * servers instead.
 */
function createApp(config = (0, config_js_1.loadConfig)()) {
    const app = (0, express_1.default)();
    app.disable("x-powered-by");
    app.use(express_1.default.json());
    // No artificial latency, mounted before any latency middleware.
    app.get("/health", health_js_1.healthHandler);
    const api = express_1.default.Router();
    // Own BFF overhead, added on top of downstream time, applied to every
    // /api/* route (never /health).
    api.use((0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_BFF_OVERHEAD", { mean: 25, stdDev: 10, min: 8, max: 70 })));
    api.get("/home", (0, home_js_1.homeHandler)(config));
    api.get("/categories", (0, categories_js_1.listCategoriesHandler)(config));
    api.get("/categories/:slug", (0, categories_js_1.getCategoryHandler)(config));
    api.get("/categories/:slug/products", (0, categories_js_1.listCategoryProductsHandler)(config));
    api.get("/products/:slug", (0, products_js_1.getProductHandler)(config));
    api.get("/search", (0, search_js_1.searchHandler)(config));
    api.get("/cart", (0, cart_js_1.getCartHandler)(config));
    api.post("/cart/items", (0, cart_js_1.addCartItemHandler)(config));
    api.patch("/cart/items/:productId", (0, cart_js_1.updateCartItemHandler)(config));
    api.delete("/cart/items/:productId", (0, cart_js_1.removeCartItemHandler)(config));
    api.post("/cart/promo", (0, cart_js_1.applyPromoHandler)(config));
    api.post("/auth/login", (0, auth_js_1.loginHandler)(config));
    api.post("/auth/logout", (0, auth_js_1.logoutHandler)(config));
    api.get("/auth/session", (0, auth_js_1.sessionHandler)(config));
    api.post("/checkout/validate", (0, checkout_js_1.validateHandler)(config));
    api.post("/checkout/submit", (0, checkout_js_1.submitHandler)(config));
    api.get("/orders", (0, checkout_js_1.listOrdersHandler)(config));
    api.get("/orders/:id", (0, checkout_js_1.getOrderHandler)(config));
    api.use(errors_js_1.notFound);
    app.use("/api", api);
    app.use(errors_js_1.errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map