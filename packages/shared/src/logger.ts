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

type LogLevel = "info" | "warn" | "error";

function write(service: string, level: LogLevel, msg: string, fields?: LogFields): void {
  const line = {
    ts: new Date().toISOString(),
    level,
    service,
    msg,
    ...fields,
  };
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(line));
}

/**
 * Creates a logger bound to a service name. Every call emits one JSON line
 * to stdout: { ts, level, service, msg, ...fields }.
 */
export function createLogger(service: string): Logger {
  return {
    info: (msg, fields) => write(service, "info", msg, fields),
    warn: (msg, fields) => write(service, "warn", msg, fields),
    error: (msg, fields) => write(service, "error", msg, fields),
  };
}
