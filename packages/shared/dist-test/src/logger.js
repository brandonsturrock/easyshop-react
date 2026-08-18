"use strict";
/**
 * Structured single-line JSON logger to stdout. No dependencies.
 *
 * Each emitted line has the shape:
 *   { ts, level, service, msg, ...fields }
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLogger = createLogger;
function write(service, level, msg, fields) {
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
function createLogger(service) {
    return {
        info: (msg, fields) => write(service, "info", msg, fields),
        warn: (msg, fields) => write(service, "warn", msg, fields),
        error: (msg, fields) => write(service, "error", msg, fields),
    };
}
//# sourceMappingURL=logger.js.map