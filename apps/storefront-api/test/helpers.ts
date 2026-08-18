import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import type { AppConfig } from "../src/config.js";

export interface RecordedRequest {
  method: string;
  path: string;
  headers: http.IncomingHttpHeaders;
  body: unknown;
  startedAt: number;
  endedAt: number;
}

export interface StubHandle {
  url: string;
  requests: RecordedRequest[];
  close(): Promise<void>;
}

export type StubResponder = (
  req: RecordedRequest,
  res: http.ServerResponse,
) => void | Promise<void>;

function readBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString("utf8");
    });
    req.on("end", () => {
      if (raw.length === 0) {
        resolve(undefined);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(raw);
      }
    });
  });
}

/** Starts a tiny stub HTTP server on port 0, recording every request. */
export async function startStub(respond: StubResponder): Promise<StubHandle> {
  const requests: RecordedRequest[] = [];

  const server = http.createServer((req, res) => {
    const startedAt = Date.now();
    void readBody(req).then(async (body) => {
      const recorded: RecordedRequest = {
        method: req.method ?? "GET",
        path: req.url ?? "/",
        headers: req.headers,
        body,
        startedAt,
        endedAt: startedAt,
      };
      requests.push(recorded);
      res.once("finish", () => {
        recorded.endedAt = Date.now();
      });
      await respond(recorded, res);
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${addr.port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json" });
  res.end(text);
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface AppHandle {
  url: string;
  close(): Promise<void>;
}

/** Binds an Express app to port 0 and returns its base URL. */
export async function startApp(app: Express): Promise<AppHandle> {
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/**
 * A closed port that refuses connections, for testing 502 handling. Bound
 * and immediately released so it's a real, valid, but unlistened port
 * (port 1 would fail fetch with "bad port" instead of ECONNREFUSED).
 */
export async function unreachableUrl(): Promise<string> {
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as AddressInfo;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${addr.port}`;
}

let cachedUnreachable: Promise<string> | undefined;
function getUnreachableUrl(): Promise<string> {
  if (!cachedUnreachable) {
    cachedUnreachable = unreachableUrl();
  }
  return cachedUnreachable;
}

/** Builds an AppConfig for tests; unspecified services point at a dead port. */
export async function testConfig(overrides: Partial<AppConfig> = {}): Promise<AppConfig> {
  const dead = await getUnreachableUrl();
  return {
    port: 0,
    catalogServiceUrl: dead,
    authServiceUrl: dead,
    cartServiceUrl: dead,
    checkoutServiceUrl: dead,
    ...overrides,
  };
}
