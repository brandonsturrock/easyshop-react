import { createLogger } from "@easyshop/shared";
import { createApp } from "./app.js";

const logger = createLogger("catalog-service");
const port = Number(process.env.CATALOG_SERVICE_PORT ?? "3001");

const app = createApp();
const server = app.listen(port, () => {
  logger.info("catalog-service listening", { port });
});

function shutdown(signal: string): void {
  logger.info("shutting down", { signal });
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
