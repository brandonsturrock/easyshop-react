import { createLogger } from "@easyshop/shared";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const logger = createLogger("storefront-api");
const config = loadConfig();
const app = createApp(config);

const server = app.listen(config.port, () => {
  logger.info("storefront-api listening", { port: config.port });
});

function shutdown(signal: string): void {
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
