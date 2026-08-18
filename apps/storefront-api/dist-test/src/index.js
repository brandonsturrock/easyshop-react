"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_1 = require("@easyshop/shared");
const app_js_1 = require("./app.js");
const config_js_1 = require("./config.js");
const logger = (0, shared_1.createLogger)("storefront-api");
const config = (0, config_js_1.loadConfig)();
const app = (0, app_js_1.createApp)(config);
const server = app.listen(config.port, () => {
    logger.info("storefront-api listening", { port: config.port });
});
function shutdown(signal) {
    logger.info("shutting down", { signal });
    server.close((err) => {
        if (err) {
            logger.error("error during shutdown", { error: err.message });
            process.exitCode = 1;
            return;
        }
        process.exitCode = 0;
    });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
//# sourceMappingURL=index.js.map