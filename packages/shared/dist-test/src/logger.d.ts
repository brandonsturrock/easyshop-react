/**
 * Structured single-line JSON logger to stdout. No dependencies.
 *
 * Each emitted line has the shape:
 *   { ts, level, service, msg, ...fields }
 */
export type LogFields = Record<string, unknown>;
export interface Logger {
    info(msg: string, fields?: LogFields): void;
    warn(msg: string, fields?: LogFields): void;
    error(msg: string, fields?: LogFields): void;
}
/**
 * Creates a logger bound to a service name. Every call emits one JSON line
 * to stdout: { ts, level, service, msg, ...fields }.
 */
export declare function createLogger(service: string): Logger;
