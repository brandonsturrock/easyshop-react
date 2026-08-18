import http from "node:http";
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
export type StubResponder = (req: RecordedRequest, res: http.ServerResponse) => void | Promise<void>;
/** Starts a tiny stub HTTP server on port 0, recording every request. */
export declare function startStub(respond: StubResponder): Promise<StubHandle>;
export declare function sendJson(res: http.ServerResponse, status: number, body: unknown): void;
export declare function delay(ms: number): Promise<void>;
export interface AppHandle {
    url: string;
    close(): Promise<void>;
}
/** Binds an Express app to port 0 and returns its base URL. */
export declare function startApp(app: Express): Promise<AppHandle>;
/**
 * A closed port that refuses connections, for testing 502 handling. Bound
 * and immediately released so it's a real, valid, but unlistened port
 * (port 1 would fail fetch with "bad port" instead of ECONNREFUSED).
 */
export declare function unreachableUrl(): Promise<string>;
/** Builds an AppConfig for tests; unspecified services point at a dead port. */
export declare function testConfig(overrides?: Partial<AppConfig>): Promise<AppConfig>;
