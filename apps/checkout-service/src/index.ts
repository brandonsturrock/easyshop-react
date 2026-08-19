import express, { type NextFunction, type Request, type Response } from "express";
import type { Server } from "node:http";
import {
  createLogger,
  latencyFromEnv,
  latencyMiddleware,
  serviceFetch,
  propagateHeaders,
  ServiceError,
  type ApiError,
  type Cart,
  type CartLine,
  type CheckoutValidateRequest,
  type CheckoutSubmitRequest,
  type CheckoutSubmitResponse,
  type Order,
  type OrderSummary,
  type Product,
} from "@easyshop/shared";
import { LruMap } from "./lruMap.js";
import { validateCheckout } from "./validate.js";
import { recomputeTotals, type TotalsConfig } from "./totals.js";
import { generateOrderId, detectCardBrand, last4 } from "./helpers.js";

const SERVICE_NAME = "checkout-service";
const logger = createLogger(SERVICE_NAME);

const SESSION_HEADER = "x-easyshop-session";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const envFloat = envInt;

function envUrl(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw && raw.length > 0 ? raw : fallback;
}

const PORT = envInt("CHECKOUT_SERVICE_PORT", 3004);
const SESSION_LRU_MAX = envInt("SESSION_LRU_MAX", 5000);

function cartServiceUrl(): string {
  return envUrl("CART_SERVICE_URL", "http://cart.easyshop.demo:3003");
}
function catalogServiceUrl(): string {
  return envUrl("CATALOG_SERVICE_URL", "http://catalog.easyshop.demo:3001");
}
function paymentSimUrl(): string {
  return envUrl("PAYMENT_SIM_URL", "http://payments.easyshop.demo:3005");
}

function totalsConfig(): TotalsConfig {
  return {
    taxRate: envFloat("CART_TAX_RATE", 0.0875),
    freeShippingThreshold: envInt("CART_FREE_SHIPPING_THRESHOLD_CENTS", 7500),
    flatShippingCents: envInt("CART_FLAT_SHIPPING_CENTS", 599),
  };
}

/**
 * catalog-service's batch re-validation endpoint. Not itself part of the
 * frozen @easyshop/shared contract (that only defines the `Product` shape),
 * so this is the assumed request/response shape this service integrates
 * against: POST /products/batch { ids } -> Product[] (bare array).
 */
type CatalogBatchResponse = Product[];

interface AuthorizeSuccessResponse {
  authorized: true;
  transactionId: string;
  amount: number;
  authorizedAt: string;
}

const ordersBySession = new LruMap<string, Order[]>(SESSION_LRU_MAX);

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

function toOrderSummary(order: Order): OrderSummary {
  return {
    id: order.id,
    total: order.total,
    status: order.status,
    placedAt: order.placedAt,
    itemCount: order.lines.reduce((sum, l) => sum + l.quantity, 0),
  };
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  // Health check: mounted before any latency middleware, no artificial delay.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: SERVICE_NAME, uptime: process.uptime() });
  });

  app.use(requireSession);

  app.post(
    "/validate",
    latencyMiddleware(
      latencyFromEnv("LAT_CHECKOUT_VALIDATE", { mean: 380, stdDev: 100, min: 180, max: 700 }),
    ),
    (req: Request, res: Response) => {
      const body = req.body as Partial<CheckoutValidateRequest>;
      res.status(200).json(validateCheckout(body));
    },
  );

  app.post("/submit", async (req: Request, res: Response, next: NextFunction) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const body = req.body as Partial<CheckoutSubmitRequest> | undefined;
    const headers = propagateHeaders(req);

    if (
      !body ||
      !body.shippingAddress ||
      !body.payment ||
      typeof body.payment.cardNumber !== "string"
    ) {
      sendError(res, 422, "invalid_request", "shippingAddress and payment are required");
      return;
    }
    const shippingAddress = body.shippingAddress;
    const payment = body.payment;

    try {
      // Step 1: fetch the cart. STRICTLY sequential — do not parallelize
      // with the calls below. This chain is what makes the Dynatrace
      // service-flow diagram worth showing.
      const cart = await serviceFetch<Cart>(`${cartServiceUrl()}/cart`, { headers });

      if (cart.lines.length === 0) {
        sendError(res, 422, "empty_cart", "Your cart is empty");
        return;
      }

      // Step 2: re-validate prices and stock against the catalog.
      const catalogResponse = await serviceFetch<CatalogBatchResponse>(
        `${catalogServiceUrl()}/products/batch`,
        { method: "POST", headers, body: { ids: cart.lines.map((l) => l.productId) } },
      );

      const productsById = new Map(catalogResponse.map((p) => [p.id, p]));
      const revalidatedLines: CartLine[] = [];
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

      const totals = recomputeTotals(revalidatedLines, cart.promoCode, totalsConfig());

      // Step 3: authorize payment for the recomputed total. A failure here
      // (e.g. a 402 decline from payment-sim) must surface to the caller
      // unchanged, and must NOT create an order or clear the cart.
      let authorizeResult: AuthorizeSuccessResponse;
      try {
        authorizeResult = await serviceFetch<AuthorizeSuccessResponse>(
          `${paymentSimUrl()}/authorize`,
          {
            method: "POST",
            headers,
            body: {
              amount: totals.total,
              currency: "USD",
              cardLast4: last4(payment.cardNumber),
              cardBrand: detectCardBrand(payment.cardNumber),
            },
          },
        );
      } catch (err) {
        if (err instanceof ServiceError) {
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
      const order: Order = {
        id: generateOrderId(),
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
        cardLast4: last4(payment.cardNumber),
      };
      const existing = ordersBySession.get(sessionId) ?? [];
      existing.unshift(order);
      ordersBySession.set(sessionId, existing);

      // Step 5: clear the cart, only after the order is safely recorded.
      try {
        await serviceFetch<Cart>(`${cartServiceUrl()}/cart`, { method: "DELETE", headers });
      } catch (err) {
        // The order is already placed; a failure to clear the cart is
        // logged but must not fail the checkout for the customer.
        logger.error("failed to clear cart after successful checkout", {
          error: (err as Error).message,
          orderId: order.id,
        });
      }

      const response: CheckoutSubmitResponse = { order };
      res.status(201).json(response);
    } catch (err) {
      logger.error("checkout submit failed", { error: (err as Error).message });
      next(err as Error);
    }
  });

  app.get("/orders", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const orders = ordersBySession.get(sessionId) ?? [];
    const summaries: OrderSummary[] = orders.map(toOrderSummary);
    res.json(summaries);
  });

  app.get("/orders/:id", (req: Request, res: Response) => {
    const sessionId = (req as Request & { sessionId: string }).sessionId;
    const orders = ordersBySession.get(sessionId) ?? [];
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) {
      sendError(res, 404, "order_not_found", `No order with id "${req.params.id}"`);
      return;
    }
    res.json(order);
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error("unhandled error", { error: err.message });
    if (err instanceof ServiceError) {
      sendError(res, 502, "downstream_error", err.message);
      return;
    }
    sendError(res, 500, "internal_error", "Internal server error");
  });

  return app;
}

function main(): void {
  const app = createApp();
  const server: Server = app.listen(PORT, () => {
    logger.info("checkout-service listening", { port: PORT });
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
