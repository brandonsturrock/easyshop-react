"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_1 = require("@easyshop/shared");
const app_js_1 = require("./app.js");
const logger = (0, shared_1.createLogger)("catalog-service");
const port = Number(process.env.CATALOG_SERVICE_PORT ?? "3001");
const app = (0, app_js_1.createApp)();
const server = app.listen(port, () => {
    logger.info("catalog-service listening", { port });
});
function shutdown(signal) {
    logger.info("shutting down", { signal });
    server.close(() => {
        process.exit(0);
    });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
//# sourceMappingURL=index.js.map