import express, { type Express, type Request, type Response } from "express";
import {
  createLogger,
  latencyFromEnv,
  latencyMiddleware,
  type ApiError,
  type AuthSession,
  type LoginRequest,
  type SessionResponse,
} from "@easyshop/shared";
import { getUserByEmail, getUserById } from "./users.js";
import { SessionStore } from "./sessions.js";

const logger = createLogger("auth-service");

const LOGIN_DEFAULTS = { mean: 480, stdDev: 120, min: 240, max: 900 };
const SESSION_DEFAULTS = { mean: 90, stdDev: 30, min: 40, max: 220 };

function bearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (typeof header !== "string") return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : undefined;
}

/**
 * Builds a fresh Express app. Latency configs, the LRU session cap, and the
 * demo password are read from process.env at call time (not module load
 * time) so tests can tune them per-suite by setting env vars before calling
 * createApp().
 */
export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  const maxSessions = Number(process.env.SESSION_LRU_MAX ?? "5000");
  const sessions = new SessionStore(Number.isFinite(maxSessions) && maxSessions > 0 ? maxSessions : 5000);

  // GET /health — mounted before any latency middleware, no artificial delay.
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", service: "auth-service", uptime: process.uptime() });
  });

  const loginDelay = latencyMiddleware(latencyFromEnv("LAT_AUTH_LOGIN", LOGIN_DEFAULTS));
  const sessionDelay = latencyMiddleware(latencyFromEnv("LAT_AUTH_SESSION", SESSION_DEFAULTS));

  app.post("/login", loginDelay, (req: Request, res: Response) => {
    const demoPassword = process.env.AUTH_DEMO_PASSWORD ?? "easyshop";
    const { email, password } = (req.body ?? {}) as Partial<LoginRequest>;

    const user = typeof email === "string" ? getUserByEmail(email) : undefined;
    const passwordOk = typeof password === "string" && password === demoPassword;

    // Same branch shape (and same latency middleware) for both the
    // unknown-email and wrong-password cases, so there is no user
    // enumeration by response content or timing.
    if (!user || !passwordOk) {
      logger.warn("login failed", { email: typeof email === "string" ? email : undefined });
      const body: ApiError = {
        code: "invalid_credentials",
        message: "Incorrect email or password",
        status: 401,
      };
      res.status(401).json(body);
      return;
    }

    const token = sessions.create(user.id);
    const body: AuthSession = { token, user };
    res.json(body);
  });

  app.post("/logout", sessionDelay, (req: Request, res: Response) => {
    const token = bearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.status(204).end();
  });

  app.get("/session", sessionDelay, (req: Request, res: Response) => {
    const token = bearerToken(req);
    const record = token ? sessions.get(token) : undefined;
    const owner = record ? getUserById(record.userId) : undefined;

    if (!owner) {
      const body: SessionResponse = { authenticated: false };
      res.status(200).json(body);
      return;
    }

    const body: SessionResponse = { authenticated: true, user: owner };
    res.status(200).json(body);
  });

  return app;
}
