"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.forwardQuery = forwardQuery;
/**
 * Rebuilds a query string from `req.query`, forwarding only string/array-of-
 * string values (Express's ParsedQs allows nested objects we never expect
 * here). If `allow` is given, only those keys are forwarded.
 */
function forwardQuery(query, allow) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (allow && !allow.includes(key))
            continue;
        if (typeof value === "string") {
            params.append(key, value);
        }
        else if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === "string") {
                    params.append(key, item);
                }
            }
        }
    }
    const qs = params.toString();
    return qs.length > 0 ? `?${qs}` : "";
}
//# sourceMappingURL=query.js.map