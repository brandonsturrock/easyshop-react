"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const shared_1 = require("@easyshop/shared");
const lruMap_js_1 = require("./lruMap.js");
const validate_js_1 = require("./validate.js");
const totals_js_1 = require("./totals.js");
const helpers_js_1 = require("./helpers.js");
const SERVICE_NAME = "checkout-service";
const logger = (0, shared_1.createLogger)(SERVICE_NAME);
const SESSION_HEADER = "x-easyshop-session";
function envInt(name, fallback) {
    const raw = process.env[name];
    if (raw === undefined || raw === "")
        return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
}
const envFloat = envInt;
function envUrl(name, fallback) {
    const raw = process.env[name];
    return raw && raw.length > 0 ? raw : fallback;
}
const PORT = envInt("CHECKOUT_SERVICE_PORT", 3004);
const SESSION_LRU_MAX = envInt("SESSION_LRU_MAX", 5000);
function cartServiceUrl() {
    return envUrl("CART_SERVICE_URL", "http://cart-service:3003");
}
function catalogServiceUrl() {
    return envUrl("CATALOG_SERVICE_URL", "http://catalog-service:3001");
}
function paymentSimUrl() {
    return envUrl("PAYMENT_SIM_URL", "http://payment-sim:3005");
}
function totalsConfig() {
    return {
        taxRate: envFloat("CART_TAX_RATE", 0.0875),
        freeShippingThreshold: envInt("CART_FREE_SHIPPING_THRESHOLD_CENTS", 7500),
        flatShippingCents: envInt("CART_FLAT_SHIPPING_CENTS", 599),
    };
}
const ordersBySession = new lruMap_js_1.LruMap(SESSION_LRU_MAX);
function sendError(res, status, code, message) {
    const body = { code, message, status };
    res.status(status).json(body);
}
function requireSession(req, res, next) {
    const header = req.headers[SESSION_HEADER];
    const sessionId = Array.isArray(header) ? header[0] : header;
    if (!sessionId) {
        sendError(res, 400, "missing_session", `Missing required ${SESSION_HEADER} header`);
        return;
    }
    req.sessionId = sessionId;
    next();
}
function toOrderSummary(order) {
    return {
        id: order.id,
        total: order.total,
        status: order.status,
        placedAt: order.placedAt,
        itemCount: order.lines.reduce((sum, l) => sum + l.quantity, 0),
    };
}
function createApp() {
    const app = (0, express_1.default)();
    app.disable("x-powered-by");
    app.use(express_1.default.json());
    // Health check: mounted before any latency middleware, no artificial delay.
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", service: SERVICE_NAME, uptime: process.uptime() });
    });
    app.use(requireSession);
    app.post("/validate", (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_CHECKOUT_VALIDATE", { mean: 180, stdDev: 60, min: 80, max: 450 })), (req, res) => {
        const body = req.body;
        res.status(200).json((0, validate_js_1.validateCheckout)(body));
    });
    app.post("/submit", async (req, res, next) => {
        const sessionId = req.sessionId;
        const body = req.body;
        const headers = (0, shared_1.propagateHeaders)(req);
        if (!body ||
            !body.shippingAddress ||
            !body.payment ||
            typeof body.payment.cardNumber !== "string") {
            sendError(res, 422, "invalid_request", "shippingAddress and payment are required");
            return;
        }
        const shippingAddress = body.shippingAddress;
        const payment = body.payment;
        try {
            // Step 1: fetch the cart. STRICTLY sequential — do not parallelize
            // with the calls below. This chain is what makes the Dynatrace
            // service-flow diagram worth showing.
            const cart = await (0, shared_1.serviceFetch)(`${cartServiceUrl()}/cart`, { headers });
            if (cart.lines.length === 0) {
                sendError(res, 422, "empty_cart", "Your cart is empty");
                return;
            }
            // Step 2: re-validate prices and stock against the catalog.
            const catalogResponse = await (0, shared_1.serviceFetch)(`${catalogServiceUrl()}/products/batch`, { method: "POST", headers, body: { ids: cart.lines.map((l) => l.productId) } });
            const productsById = new Map(catalogResponse.map((p) => [p.id, p]));
            const revalidatedLines = [];
            for (const line of cart.lines) {
                const product = productsById.get(line.productId);
                if (!product || !product.inStock) {
                    sendError(res, 409, "out_of_stock", `"${line.name}" is no longer in stock`);
                    return;
                }
                const unitPrice = product.price;
                revalidatedLines.push({
                    ...line,
                    unitPrice,
                    lineTotal: unitPrice * line.quantity,
                });
            }
            const totals = (0, totals_js_1.recomputeTotals)(revalidatedLines, cart.promoCode, totalsConfig());
            // Step 3: authorize payment for the recomputed total. A failure here
            // (e.g. a 402 decline from payment-sim) must surface to the caller
            // unchanged, and must NOT create an order or clear the cart.
            let authorizeResult;
            try {
                authorizeResult = await (0, shared_1.serviceFetch)(`${paymentSimUrl()}/authorize`, {
                    method: "POST",
                    headers,
                    body: {
                        amount: totals.total,
                        currency: "USD",
                        cardLast4: (0, helpers_js_1.last4)(payment.cardNumber),
                        cardBrand: (0, helpers_js_1.detectCardBrand)(payment.cardNumber),
                    },
                });
            }
            catch (err) {
                if (err instanceof shared_1.ServiceError) {
                    logger.warn("payment authorization failed during checkout submit", {
                        status: err.status,
                        body: err.body,
                    });
                    res
                        .status(err.status)
                        .json(err.body ?? { code: "payment_failed", message: err.message });
                    return;
                }
                throw err;
            }
            void authorizeResult;
            // Step 4: create the order.
            const order = {
                id: (0, helpers_js_1.generateOrderId)(),
                sessionId,
                lines: revalidatedLines,
                subtotal: totals.subtotal,
                discount: totals.discount,
                shipping: totals.shipping,
                tax: totals.tax,
                total: totals.total,
                status: "placed",
                placedAt: new Date().toISOString(),
                shippingAddress,
                cardLast4: (0, helpers_js_1.last4)(payment.cardNumber),
            };
            const existing = ordersBySession.get(sessionId) ?? [];
            existing.unshift(order);
            ordersBySession.set(sessionId, existing);
            // Step 5: clear the cart, only after the order is safely recorded.
            try {
                await (0, shared_1.serviceFetch)(`${cartServiceUrl()}/cart`, { method: "DELETE", headers });
            }
            catch (err) {
                // The order is already placed; a failure to clear the cart is
                // logged but must not fail the checkout for the customer.
                logger.error("failed to clear cart after successful checkout", {
                    error: err.message,
                    orderId: order.id,
                });
            }
            const response = { order };
            res.status(201).json(response);
        }
        catch (err) {
            logger.error("checkout submit failed", { error: err.message });
            next(err);
        }
    });
    app.get("/orders", (req, res) => {
        const sessionId = req.sessionId;
        const orders = ordersBySession.get(sessionId) ?? [];
        const summaries = orders.map(toOrderSummary);
        res.json(summaries);
    });
    app.get("/orders/:id", (req, res) => {
        const sessionId = req.sessionId;
        const orders = ordersBySession.get(sessionId) ?? [];
        const order = orders.find((o) => o.id === req.params.id);
        if (!order) {
            sendError(res, 404, "order_not_found", `No order with id "${req.params.id}"`);
            return;
        }
        res.json(order);
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    app.use((err, _req, res, _next) => {
        logger.error("unhandled error", { error: err.message });
        if (err instanceof shared_1.ServiceError) {
            sendError(res, 502, "downstream_error", err.message);
            return;
        }
        sendError(res, 500, "internal_error", "Internal server error");
    });
    return app;
}
function main() {
    const app = createApp();
    const server = app.listen(PORT, () => {
        logger.info("checkout-service listening", { port: PORT });
    });
    const shutdown = (signal) => {
        logger.info("shutting down", { signal });
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}
if (require.main === module) {
    main();
}
//# sourceMappingURL=index.js.map