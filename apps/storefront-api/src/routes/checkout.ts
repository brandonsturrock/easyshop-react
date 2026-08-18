import type {
  CheckoutSubmitRequest,
  CheckoutSubmitResponse,
  CheckoutValidateRequest,
  CheckoutValidateResponse,
  Order,
  OrderSummary,
} from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";

export function validateHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const result = await callService<CheckoutValidateResponse>(
      "checkout-service",
      req,
      `${config.checkoutServiceUrl}/validate`,
      { method: "POST", body: req.body as CheckoutValidateRequest },
    );
    res.json(result);
  });
}

export function submitHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const result = await callService<CheckoutSubmitResponse>(
      "checkout-service",
      req,
      `${config.checkoutServiceUrl}/submit`,
      { method: "POST", body: req.body as CheckoutSubmitRequest },
    );
    res.json(result);
  });
}

export function listOrdersHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const orders = await callService<OrderSummary[]>(
      "checkout-service",
      req,
      `${config.checkoutServiceUrl}/orders`,
    );
    res.json(orders);
  });
}

export function getOrderHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const id = encodeURIComponent(req.params.id);
    const order = await callService<Order>(
      "checkout-service",
      req,
      `${config.checkoutServiceUrl}/orders/${id}`,
    );
    res.json(order);
  });
}
