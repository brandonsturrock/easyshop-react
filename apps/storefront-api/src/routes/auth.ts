import type { AuthSession, LoginRequest, SessionResponse } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";

export function loginHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const session = await callService<AuthSession>(
      "auth-service",
      req,
      `${config.authServiceUrl}/login`,
      { method: "POST", body: req.body as LoginRequest },
    );
    res.json(session);
  });
}

export function logoutHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    await callService<void>("auth-service", req, `${config.authServiceUrl}/logout`, {
      method: "POST",
    });
    res.status(204).end();
  });
}

/** GET /api/auth/session forwards the inbound bearer token, if any. */
export function sessionHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const authorization = req.headers.authorization;
    const session = await callService<SessionResponse>(
      "auth-service",
      req,
      `${config.authServiceUrl}/session`,
      { headers: authorization ? { authorization } : {} },
    );
    res.json(session);
  });
}
