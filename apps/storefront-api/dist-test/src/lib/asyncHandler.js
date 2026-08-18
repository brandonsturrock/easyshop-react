"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.asyncHandler = asyncHandler;
/**
 * Wraps an async Express handler so a rejected promise is forwarded to
 * `next()` (and therefore to the central error handler) instead of being
 * swallowed. Express 4 does not do this automatically.
 */
function asyncHandler(fn) {
    return (req, res, next) => {
        fn(req, res, next).catch(next);
    };
}
//# sourceMappingURL=asyncHandler.js.map