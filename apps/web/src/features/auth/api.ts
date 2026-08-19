import type { AuthSession, LoginRequest, SessionResponse } from "@easyshop/shared";
import { api } from "../../lib/apiClient";

export function login(body: LoginRequest, signal?: AbortSignal): Promise<AuthSession> {
  return api.post<AuthSession>("/auth/login", body, signal);
}

export function logout(signal?: AbortSignal): Promise<void> {
  return api.post<void>("/auth/logout", undefined, signal);
}

export function fetchSession(signal?: AbortSignal): Promise<SessionResponse> {
  return api.get<SessionResponse>("/auth/session", signal);
}
