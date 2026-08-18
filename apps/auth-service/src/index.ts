import { createLogger } from "@easyshop/shared";
import { createApp } from "./app.js";

const logger = createLogger("auth-service");
const port = Number(process.env.AUTH_SERVICE_PORT ?? "3002");

const app = createApp();
const server = app.listen(port, () => {
  logger.info("auth-service listening", { port });
});

function shutdown(signal: string): void {
  logger.info("shutting down", { signal });
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
