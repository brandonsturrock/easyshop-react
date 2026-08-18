import express, { type NextFunction, type Request, type Response } from "express";
import type { Server } from "node:http";
import { randomBytes } from "node:crypto";
import { createLogger, latencyFromEnv, latencyMiddleware, sleep, type ApiError } from "@easyshop/shared";

const SERVICE_NAME = "payment-sim";
const logger = createLogger(SERVICE_NAME);

/**
 * payment-sim's own request/response shapes. Not part of the shared domain
 * contract (`PaymentDetails` in @easyshop/shared is the checkout-facing card
 * form; this is the internal authorize call checkout-service makes after
 * recomputing the order total).
 */
interface AuthorizeRequest {
  amount: number;
  currency: string;
  cardLast4: string;
  cardBrand: string;
}

interface AuthorizeSuccessResponse {
  authorized: true;
  transactionId: string;
  amount: number;
  authorizedAt: string;
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const envFloat = envInt;

const PORT = envInt("PAYMENT_SIM_PORT", 3005);

function sendError(res: Response, status: number, code: string, message: string): void {
  const body: ApiError = { code, message, status };
  res.status(status).json(body);
}

function randomTransactionId(): string {
  return `tx_${randomBytes(12).toString("hex")}`; // 24 hex chars
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  // Health check: mounted before the latency middleware, no artificial delay.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: SERVICE_NAME, uptime: process.uptime() });
  });

  app.use(
    latencyMiddleware(
      latencyFromEnv("LAT_PAYMENT_AUTHORIZE", { mean: 420, stdDev: 140, min: 180, max: 1100 }),
    ),
  );

  app.post("/authorize", async (req: Request, res: Response) => {
    const body = req.body as Partial<AuthorizeRequest> | undefined;
    const amount = body?.amount;
    const currency = body?.currency;
    const cardLast4 = body?.cardLast4;
    const cardBrand = body?.cardBrand;

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      typeof currency !== "string" ||
      typeof cardLast4 !== "string" ||
      typeof cardBrand !== "string"
    ) {
      sendError(res, 422, "invalid_request", "amount, currency, cardLast4, and cardBrand are required");
      return;
    }

    // Independently of outcome, a slow-tail fraction of requests get an
    // extra delay on top of the normal latency distribution.
    const slowRate = envFloat("PAYMENT_SLOW_RATE", 0.02);
    if (Math.random() < slowRate) {
      const min = envInt("PAYMENT_SLOW_EXTRA_MIN_MS", 1500);
      const max = envInt("PAYMENT_SLOW_EXTRA_MAX_MS", 3000);
      const extra = min + Math.random() * Math.max(0, max - min);
      await sleep(extra);
    }

    const errorRate = envFloat("PAYMENT_ERROR_RATE", 0.01);
    const declineRate = envFloat("PAYMENT_DECLINE_RATE", 0.03);

    // Evaluated in order: processor error, then card decline, then success.
    if (Math.random() < errorRate) {
      logger.warn("simulated processor error", { amount, currency });
      sendError(res, 500, "processor_error", "The payment processor encountered an error");
      return;
    }

    if (Math.random() < declineRate) {
      logger.info("simulated card decline", { amount, currency, cardBrand });
      sendError(
        res,
        402,
        "card_declined",
        "Your card was declined. Please try a different payment method.",
      );
      return;
    }

    const response: AuthorizeSuccessResponse = {
      authorized: true,
      transactionId: randomTransactionId(),
      amount,
      authorizedAt: new Date().toISOString(),
    };
    res.status(200).json(response);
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
    logger.info("payment-sim listening", { port: PORT });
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
