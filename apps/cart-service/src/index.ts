import express, { type NextFunction, type Request, type Response } from "express";
import type { Server } from "node:http";
import {
  createLogger,
  latencyFromEnv,
  latencyMiddleware,
  type ApiError,
  type AddCartItemRequest,
  type UpdateCartItemRequest,
  type ApplyPromoRequest,
} from "@easyshop/shared";
import { getProductById } from "@easyshop/catalog-data";
import { LruMap } from "./lruMap.js";
import { emptyState, computeCart, type CartState, type TotalsConfig } from "./totals.js";

const SERVICE_NAME = "cart-service";
const logger = createLogger(SERVICE_NAME);

const SESSION_HEADER = "x-easyshop-session";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envFloat(name: string, fallback: number): number {
  return envInt(name, fallback);
}

const PORT = envInt("CART_SERVICE_PORT", 3003);
const SESSION_LRU_MAX = envInt("SESSION_LRU_MAX", 5000);

const TOTALS_CONFIG: TotalsConfig = {
  taxRate: envFloat("CART_TAX_RATE", 0.0875),
  freeShippingThreshold: envInt("CART_FREE_SHIPPING_THRESHOLD_CENTS", 7500),
  flatShippingCents: envInt("CART_FLAT_SHIPPING_CENTS", 599),
};

const carts = new LruMap<string, CartState>(SESSION_LRU_MAX);

function getState(sessionId: string): CartState {
  const existing = carts.get(sessionId);
  if (existing) return existing;
  const created = emptyState();
  carts.set(sessionId, created);
  return created;
}

function sendError(res: Response, status: number, code: string, message: string): void {
  const body: ApiError = { code, message, status };
  res.status(status).json(body);
}

function requireSession(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers[SESSION_HEADER];
  const sessionId = Array.isArray(header) ? header[0] : header;
  if (!sessionId) {
    sendError(res, 400, "missing_session", `Missing required ${SESSION_HEADER} header`);
    return;
  }
  (req as Request & { sessionId: string }).sessionId = sessionId;
  next();
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  // Health check: mounted before the latency middleware, no artificial delay.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: SERVICE_NAME, uptime: process.uptime() });
  });

  app.use(latencyMiddleware(latencyFromEnv("LAT_CART", { mean: 240, stdDev: 70, min: 110, max: 500 })));
  app.use(requireSession);

  app.get("/cart", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const state = getState(sessionId);
    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  app.post("/cart/items", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const body = req.body as Partial<AddCartItemRequest> | undefined;
    const productId = body?.productId;
    const quantity = body?.quantity;

    if (typeof productId !== "string" || typeof quantity !== "number") {
      sendError(res, 422, "invalid_request", "productId and quantity are required");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      sendError(res, 422, "invalid_quantity", "quantity must be an integer between 1 and 10");
      return;
    }

    const product = getProductById(productId);
    if (!product) {
      sendError(res, 404, "product_not_found", `No product with id "${productId}"`);
      return;
    }
    if (!product.inStock) {
      sendError(res, 409, "out_of_stock", `"${product.name}" is out of stock`);
      return;
    }

    const state = getState(sessionId);
    const existingLine = state.lines.find((l) => l.productId === productId);
    if (existingLine) {
      existingLine.quantity += quantity;
      existingLine.unitPrice = product.price;
      existingLine.lineTotal = existingLine.unitPrice * existingLine.quantity;
    } else {
      state.lines.push({
        id: productId,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.image,
        unitPrice: product.price,
        quantity,
        lineTotal: product.price * quantity,
      });
    }
    carts.set(sessionId, state);

    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  app.patch("/cart/items/:productId", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const { productId } = req.params;
    const body = req.body as Partial<UpdateCartItemRequest> | undefined;
    const quantity = body?.quantity;

    if (typeof quantity !== "number" || !Number.isInteger(quantity)) {
      sendError(res, 422, "invalid_quantity", "quantity must be an integer");
      return;
    }

    const state = getState(sessionId);
    const lineIndex = state.lines.findIndex((l) => l.productId === productId);

    if (quantity === 0) {
      if (lineIndex !== -1) {
        state.lines.splice(lineIndex, 1);
        carts.set(sessionId, state);
      }
      res.json(computeCart(sessionId, state, TOTALS_CONFIG));
      return;
    }

    if (quantity < 0 || quantity > 10) {
      sendError(res, 422, "invalid_quantity", "quantity must be between 0 and 10");
      return;
    }

    if (lineIndex === -1) {
      sendError(res, 404, "item_not_found", `No cart line for product "${productId}"`);
      return;
    }

    const line = state.lines[lineIndex];
    line.quantity = quantity;
    line.lineTotal = line.unitPrice * quantity;
    carts.set(sessionId, state);

    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  app.delete("/cart/items/:productId", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const { productId } = req.params;
    const state = getState(sessionId);
    state.lines = state.lines.filter((l) => l.productId !== productId);
    carts.set(sessionId, state);
    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  app.post("/cart/promo", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const body = req.body as Partial<ApplyPromoRequest> | undefined;
    const raw = body?.promoCode;

    if (typeof raw !== "string" || raw.trim().length === 0) {
      sendError(res, 422, "invalid_promo", "promoCode is required");
      return;
    }

    const normalized = raw.trim().toUpperCase();
    if (normalized !== "SAVE10" && normalized !== "FREESHIP") {
      sendError(res, 422, "invalid_promo", `"${raw}" is not a valid promo code`);
      return;
    }

    const state = getState(sessionId);
    state.promoCode = normalized;
    carts.set(sessionId, state);

    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  app.delete("/cart", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const state = emptyState();
    carts.set(sessionId, state);
    res.json(computeCart(sessionId, state, TOTALS_CONFIG));
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error("unhandled error", { error: err.message });
    sendError(res, 500, "internal_error", "Internal server error");
  });

  return app;
}

function main(): void {
  const app = createApp();
  const server: Server = app.listen(PORT, () => {
    logger.info("cart-service listening", { port: PORT });
  });

  const shutdown = (signal: string): void => {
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
