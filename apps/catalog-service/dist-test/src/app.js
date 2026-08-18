"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const shared_1 = require("@easyshop/shared");
const catalog_data_1 = require("@easyshop/catalog-data");
const query_js_1 = require("./query.js");
const search_js_1 = require("./search.js");
const logger = (0, shared_1.createLogger)("catalog-service");
const LIST_DEFAULTS = { mean: 90, stdDev: 30, min: 40, max: 220 };
const DETAIL_DEFAULTS = { mean: 70, stdDev: 25, min: 30, max: 180 };
const SEARCH_DEFAULTS = { mean: 160, stdDev: 55, min: 70, max: 400 };
function notFound(res, code, message) {
    const body = { code, message, status: 404 };
    res.status(404).json(body);
}
/**
 * Builds a fresh Express app. Latency configs and failure rates are read
 * from process.env at call time (not module load time) so tests can tune
 * them per-suite by setting env vars before calling createApp().
 */
function createApp() {
    const app = (0, express_1.default)();
    app.disable("x-powered-by");
    app.use(express_1.default.json());
    // GET /health — mounted before any latency middleware, no artificial delay.
    app.get("/health", (_req, res) => {
        res.json({ status: "ok", service: "catalog-service", uptime: process.uptime() });
    });
    const listDelay = (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_CATALOG_LIST", LIST_DEFAULTS));
    const detailDelay = (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_CATALOG_DETAIL", DETAIL_DEFAULTS));
    const searchDelay = (0, shared_1.latencyMiddleware)((0, shared_1.latencyFromEnv)("LAT_CATALOG_SEARCH", SEARCH_DEFAULTS));
    app.get("/categories", listDelay, (_req, res) => {
        res.json(catalog_data_1.categories);
    });
    app.get("/categories/:slug", detailDelay, (req, res) => {
        const category = (0, catalog_data_1.getCategoryBySlug)(req.params.slug);
        if (!category) {
            notFound(res, "category_not_found", `No category with slug "${req.params.slug}"`);
            return;
        }
        res.json(category);
    });
    app.get("/categories/:slug/products", listDelay, (req, res) => {
        const category = (0, catalog_data_1.getCategoryBySlug)(req.params.slug);
        if (!category) {
            notFound(res, "category_not_found", `No category with slug "${req.params.slug}"`);
            return;
        }
        const base = (0, catalog_data_1.getProductsByCategory)(req.params.slug);
        const query = (0, query_js_1.parseListQuery)(req.query);
        res.json((0, query_js_1.buildListResult)(base, query));
    });
    app.get("/products/:slug", detailDelay, (req, res) => {
        const errorRate = Number(process.env.CATALOG_DETAIL_ERROR_RATE ?? "0.005");
        if (Number.isFinite(errorRate) && errorRate > 0 && Math.random() < errorRate) {
            logger.warn("injected catalog_unavailable", { slug: req.params.slug });
            const body = {
                code: "catalog_unavailable",
                message: "Catalog service is temporarily unavailable",
                status: 503,
            };
            res.status(503).json(body);
            return;
        }
        const product = (0, catalog_data_1.getProductBySlug)(req.params.slug);
        if (!product) {
            notFound(res, "product_not_found", `No product with slug "${req.params.slug}"`);
            return;
        }
        res.json(product);
    });
    app.post("/products/batch", detailDelay, (req, res) => {
        const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
        const found = [];
        for (const id of ids) {
            if (typeof id !== "string")
                continue;
            const product = (0, catalog_data_1.getProductById)(id);
            if (product)
                found.push(product);
        }
        res.json(found);
    });
    app.get("/related/:slug", detailDelay, (req, res) => {
        const limitRaw = Number(req.query.limit);
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 4;
        res.json((0, catalog_data_1.getRelated)(req.params.slug, limit));
    });
    app.get("/search", searchDelay, (req, res) => {
        const q = typeof req.query.q === "string" ? req.query.q : "";
        const { items, scores } = (0, search_js_1.searchProducts)(catalog_data_1.products, q);
        const query = (0, query_js_1.parseListQuery)(req.query);
        res.json((0, query_js_1.buildListResult)(items, query, scores));
    });
    app.get("/merchandising", listDelay, (_req, res) => {
        res.json({
            featured: (0, catalog_data_1.getFeatured)(),
            newArrivals: (0, catalog_data_1.getNewArrivals)(),
            bestSellers: (0, catalog_data_1.getBestSellers)(),
        });
    });
    return app;
}
//# sourceMappingURL=app.js.map