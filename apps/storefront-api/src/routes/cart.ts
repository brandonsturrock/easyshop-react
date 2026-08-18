import type { AddCartItemRequest, ApplyPromoRequest, Cart, UpdateCartItemRequest } from "@easyshop/shared";
import type { AppConfig } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { callService } from "../lib/downstream.js";

export function getCartHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const cart = await callService<Cart>("cart-service", req, `${config.cartServiceUrl}/cart`);
    res.json(cart);
  });
}

export function addCartItemHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const cart = await callService<Cart>("cart-service", req, `${config.cartServiceUrl}/cart/items`, {
      method: "POST",
      body: req.body as AddCartItemRequest,
    });
    res.json(cart);
  });
}

export function updateCartItemHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const productId = encodeURIComponent(req.params.productId);
    const cart = await callService<Cart>(
      "cart-service",
      req,
      `${config.cartServiceUrl}/cart/items/${productId}`,
      { method: "PATCH", body: req.body as UpdateCartItemRequest },
    );
    res.json(cart);
  });
}

export function removeCartItemHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const productId = encodeURIComponent(req.params.productId);
    const cart = await callService<Cart>(
      "cart-service",
      req,
      `${config.cartServiceUrl}/cart/items/${productId}`,
      { method: "DELETE" },
    );
    res.json(cart);
  });
}

export function applyPromoHandler(config: AppConfig) {
  return asyncHandler(async (req, res) => {
    const cart = await callService<Cart>("cart-service", req, `${config.cartServiceUrl}/cart/promo`, {
      method: "POST",
      body: req.body as ApplyPromoRequest,
    });
    res.json(cart);
  });
}
