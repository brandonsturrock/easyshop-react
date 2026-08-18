import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { AuthSession, ApiError, SessionResponse } from "@easyshop/shared";

// Fast latency for the whole suite.
process.env.LAT_AUTH_LOGIN_MEAN = "1";
process.env.LAT_AUTH_LOGIN_STDDEV = "0";
process.env.LAT_AUTH_LOGIN_MIN = "0";
process.env.LAT_AUTH_LOGIN_MAX = "5";
process.env.LAT_AUTH_SESSION_MEAN = "1";
process.env.LAT_AUTH_SESSION_STDDEV = "0";
process.env.LAT_AUTH_SESSION_MIN = "0";
process.env.LAT_AUTH_SESSION_MAX = "5";
process.env.AUTH_DEMO_PASSWORD = "easyshop";

import { createApp } from "../src/app.js";

let server: Server;
let baseUrl: string;

before(async () => {
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("GET /health returns ok shape", async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; service: string };
  assert.equal(body.status, "ok");
  assert.equal(body.service, "auth-service");
});

test("POST /login with correct credentials returns 200 + token shape", async () => {
  const res = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "ava.chen@example.com", password: "easyshop" }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as AuthSession;
  assert.match(body.token, /^[0-9a-f]{32}$/);
  assert.equal(body.user.email, "ava.chen@example.com");
  assert.equal(body.user.firstName, "Ava");
});

test("POST /login with wrong password returns 401 invalid_credentials", async () => {
  const res = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "ava.chen@example.com", password: "wrong" }),
  });
  assert.equal(res.status, 401);
  const body = (await res.json()) as ApiError;
  assert.equal(body.code, "invalid_credentials");
});

test("POST /login with unknown email returns 401 invalid_credentials (same message)", async () => {
  const wrongPassword = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "ava.chen@example.com", password: "wrong" }),
  });
  const unknownEmail = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "nobody@example.com", password: "easyshop" }),
  });
  assert.equal(unknownEmail.status, 401);
  const wrongBody = (await wrongPassword.json()) as ApiError;
  const unknownBody = (await unknownEmail.json()) as ApiError;
  assert.equal(unknownBody.code, "invalid_credentials");
  assert.equal(unknownBody.message, wrongBody.message);
});

test("GET /session with a valid token reports authenticated", async () => {
  const login = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "marcus.webb@example.com", password: "easyshop" }),
  });
  const { token } = (await login.json()) as AuthSession;

  const res = await fetch(`${baseUrl}/session`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as SessionResponse;
  assert.equal(body.authenticated, true);
  assert.equal(body.user?.email, "marcus.webb@example.com");
});

test("GET /session with no token is 200-anonymous, not 401", async () => {
  const res = await fetch(`${baseUrl}/session`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as SessionResponse;
  assert.equal(body.authenticated, false);
  assert.equal(body.user, undefined);
});

test("GET /session with a bogus token is 200-anonymous", async () => {
  const res = await fetch(`${baseUrl}/session`, {
    headers: { authorization: "Bearer 0000000000000000000000000000ff" },
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as SessionResponse;
  assert.equal(body.authenticated, false);
});

test("logout invalidates the token; subsequent /session is no longer authenticated", async () => {
  const login = await fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "priya.patel@example.com", password: "easyshop" }),
  });
  const { token } = (await login.json()) as AuthSession;

  const authedBefore = await fetch(`${baseUrl}/session`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(((await authedBefore.json()) as SessionResponse).authenticated, true);

  const logoutRes = await fetch(`${baseUrl}/logout`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(logoutRes.status, 204);

  const authedAfter = await fetch(`${baseUrl}/session`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const afterBody = (await authedAfter.json()) as SessionResponse;
  assert.equal(afterBody.authenticated, false);
});
