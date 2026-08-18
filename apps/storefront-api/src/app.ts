import express, { type Express } from "express";
import { latencyFromEnv, latencyMiddleware } from "@easyshop/shared";
import { type AppConfig, loadConfig } from "./config.js";
import { errorHandler, notFound } from "./errors.js";
import { healthHandler } from "./routes/health.js";
import { homeHandler } from "./routes/home.js";
import {
  getCategoryHandler,
  listCategoriesHandler,
  listCategoryProductsHandler,
} from "./routes/categories.js";
import { getProductHandler } from "./routes/products.js";
import { searchHandler } from "./routes/search.js";
import {
  addCartItemHandler,
  applyPromoHandler,
  getCartHandler,
  removeCartItemHandler,
  updateCartItemHandler,
} from "./routes/cart.js";
import { loginHandler, logoutHandler, sessionHandler } from "./routes/auth.js";
import {
  getOrderHandler,
  listOrdersHandler,
  submitHandler,
  validateHandler,
} from "./routes/checkout.js";

/**
 * Builds the Express app. `config` defaults to env-derived values
 * (`loadConfig()`); tests pass an explicit config pointing at local stub
 * servers instead.
 */
export function createApp(config: AppConfig = loadConfig()): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  // No artificial latency, mounted before any latency middleware.
  app.get("/health", healthHandler);

  const api = express.Router();

  // Own BFF overhead, added on top of downstream time, applied to every
  // /api/* route (never /health).
  api.use(
    latencyMiddleware(
      latencyFromEnv("LAT_BFF_OVERHEAD", { mean: 25, stdDev: 10, min: 8, max: 70 }),
    ),
  );

  api.get("/home", homeHandler(config));

  api.get("/categories", listCategoriesHandler(config));
  api.get("/categories/:slug", getCategoryHandler(config));
  api.get("/categories/:slug/products", listCategoryProductsHandler(config));

  api.get("/products/:slug", getProductHandler(config));

  api.get("/search", searchHandler(config));

  api.get("/cart", getCartHandler(config));
  api.post("/cart/items", addCartItemHandler(config));
  api.patch("/cart/items/:productId", updateCartItemHandler(config));
  api.delete("/cart/items/:productId", removeCartItemHandler(config));
  api.post("/cart/promo", applyPromoHandler(config));

  api.post("/auth/login", loginHandler(config));
  api.post("/auth/logout", logoutHandler(config));
  api.get("/auth/session", sessionHandler(config));

  api.post("/checkout/validate", validateHandler(config));
  api.post("/checkout/submit", submitHandler(config));
  api.get("/orders", listOrdersHandler(config));
  api.get("/orders/:id", getOrderHandler(config));

  api.use(notFound);

  app.use("/api", api);

  app.use(errorHandler);

  return app;
}
