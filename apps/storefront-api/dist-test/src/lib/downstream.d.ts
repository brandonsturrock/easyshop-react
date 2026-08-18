import type { Request } from "express";
import { type ServiceFetchOptions } from "@easyshop/shared";
export interface DownstreamOptions extends Omit<ServiceFetchOptions, "headers"> {
    headers?: Record<string, string>;
}
/** Tag attached to any error thrown from `callService`, naming the downstream service. */
export interface DownstreamTag {
    service?: string;
}
/**
 * The only sanctioned way for a storefront-api route handler to call a
 * downstream service. Always goes through `serviceFetch` and always
 * propagates the inbound session/trace headers via `propagateHeaders(req)`
 * so Dynatrace can stitch the distributed trace. Tags any thrown error with
 * the service name so the central error handler can log it.
 */
export declare function callService<T>(service: string, req: Request, url: string, opts?: DownstreamOptions): Promise<T>;
