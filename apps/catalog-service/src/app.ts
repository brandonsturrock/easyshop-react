import express, { type Express, type Request, type Response } from "express";
import {
  createLogger,
  latencyFromEnv,
  latencyMiddleware,
  type ApiError,
  type Product,
} from "@easyshop/shared";
import {
  products,
  categories,
  getCategoryBySlug,
  getProductBySlug,
  getProductById,
  getProductsByCategory,
  getFeatured,
  getNewArrivals,
  getBestSellers,
  getRelated,
} from "@easyshop/catalog-data";
import { parseListQuery, buildListResult } from "./query.js";
import { searchProducts } from "./search.js";

const logger = createLogger("catalog-service");

const LIST_DEFAULTS = { mean: 360, stdDev: 90, min: 180, max: 700 };
const DETAIL_DEFAULTS = { mean: 330, stdDev: 80, min: 160, max: 650 };
const SEARCH_DEFAULTS = { mean: 400, stdDev: 110, min: 200, max: 800 };

function notFound(res: Response, code: string, message: string): void {
  const body: ApiError = { code, message, status: 404 };
  res.status(404).json(body);
}

/**
 * Builds a fresh Express app. Latency configs and failure rates are read
 * from process.env at call time (not module load time) so tests can tune
 * them per-suite by setting env vars before calling createApp().
 */
export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  // GET /health — mounted before any latency middleware, no artificial delay.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: "catalog-service", uptime: process.uptime() });
  });

  const listDelay = latencyMiddleware(latencyFromEnv("LAT_CATALOG_LIST", LIST_DEFAULTS));
  const detailDelay = latencyMiddleware(latencyFromEnv("LAT_CATALOG_DETAIL", DETAIL_DEFAULTS));
  const searchDelay = latencyMiddleware(latencyFromEnv("LAT_CATALOG_SEARCH", SEARCH_DEFAULTS));

  app.get("/categories", listDelay, (_req: Request, res: Response) => {
    res.json(categories);
  });

  app.get("/categories/:slug", detailDelay, (req: Request, res: Response) => {
    const category = getCategoryBySlug(req.params.slug);
    if (!category) {
      notFound(res, "category_not_found", `No category with slug "${req.params.slug}"`);
      return;
    }
    res.json(category);
  });

  app.get("/categories/:slug/products", listDelay, (req: Request, res: Response) => {
    const category = getCategoryBySlug(req.params.slug);
    if (!category) {
      notFound(res, "category_not_found", `No category with slug "${req.params.slug}"`);
      return;
    }
    const base = getProductsByCategory(req.params.slug);
    const query = parseListQuery(req.query as Record<string, unknown>);
    res.json(buildListResult(base, query));
  });

  app.get("/products/:slug", detailDelay, (req: Request, res: Response) => {
    const errorRate = Number(process.env.CATALOG_DETAIL_ERROR_RATE ?? "0.005");
    if (Number.isFinite(errorRate) && errorRate > 0 && Math.random() < errorRate) {
      logger.warn("injected catalog_unavailable", { slug: req.params.slug });
      const body: ApiError = {
        code: "catalog_unavailable",
        message: "Catalog service is temporarily unavailable",
        status: 503,
      };
      res.status(503).json(body);
      return;
    }

    const product = getProductBySlug(req.params.slug);
    if (!product) {
      notFound(res, "product_not_found", `No product with slug "${req.params.slug}"`);
      return;
    }
    res.json(product);
  });

  app.post("/products/batch", detailDelay, (req: Request, res: Response) => {
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as unknown[]) : [];
    const found: Product[] = [];
    for (const id of ids) {
      if (typeof id !== "string") continue;
      const product = getProductById(id);
      if (product) found.push(product);
    }
    res.json(found);
  });

  app.get("/related/:slug", detailDelay, (req: Request, res: Response) => {
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 4;
    res.json(getRelated(req.params.slug, limit));
  });

  app.get("/search", searchDelay, (req: Request, res: Response) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const { items, scores } = searchProducts(products, q);
    const query = parseListQuery(req.query as Record<string, unknown>);
    res.json(buildListResult(items, query, scores));
  });

  app.get("/merchandising", listDelay, (_req: Request, res: Response) => {
    res.json({
      featured: getFeatured(),
      newArrivals: getNewArrivals(),
      bestSellers: getBestSellers(),
    });
  });

  return app;
}
