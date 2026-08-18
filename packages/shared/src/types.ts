// =============================================================================
// EasyShop shared domain contract.
//
// `Product` and `Category` are frozen shapes — other work packages are
// writing against them concurrently. Do not rename or add fields to those
// two interfaces. Everything else in this file is the rest of the API
// contract, derived from the route table in plan §7.
// =============================================================================

export interface Product {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  price: number; // cents
  compareAtPrice?: number; // cents
  rating: number;
  reviewCount: number;
  shortDescription: string;
  description: string;
  specs: Record<string, string>;
  tags: string[];
  inStock: boolean;
  image: string; // "/images/products/<slug>.png"
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  heroImage: string;
  productCount: number;
}

// -----------------------------------------------------------------------------
// Catalog list / search
// -----------------------------------------------------------------------------

export type ProductSort = "relevance" | "price-asc" | "price-desc" | "rating" | "newest";

export interface ProductListQuery {
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
}

export interface ProductListResult {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductSearchQuery extends ProductListQuery {
  q: string;
}

// -----------------------------------------------------------------------------
// Cart
// -----------------------------------------------------------------------------

export interface CartLine {
  id: string; // line item id
  productId: string;
  slug: string;
  name: string;
  image: string;
  unitPrice: number; // cents, price at time of add
  quantity: number;
  lineTotal: number; // cents
}

export interface Cart {
  id: string; // keyed by session
  lines: CartLine[];
  subtotal: number; // cents
  discount: number; // cents
  shipping: number; // cents
  tax: number; // cents
  total: number; // cents
  promoCode?: string;
}

export interface AddCartItemRequest {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}

export interface ApplyPromoRequest {
  promoCode: string;
}

// -----------------------------------------------------------------------------
// Auth
// -----------------------------------------------------------------------------

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse extends AuthSession {}

export interface SessionResponse {
  authenticated: boolean;
  user?: User;
}

// -----------------------------------------------------------------------------
// Checkout / orders
// -----------------------------------------------------------------------------

export interface Address {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone?: string;
}

export type OrderStatus = "placed" | "processing" | "shipped" | "delivered" | "cancelled";

export interface Order {
  id: string; // e.g. "ES-8F3K2Q"
  sessionId: string;
  lines: CartLine[];
  subtotal: number; // cents
  discount: number; // cents
  shipping: number; // cents
  tax: number; // cents
  total: number; // cents
  status: OrderStatus;
  placedAt: string; // ISO 8601
  shippingAddress: Address;
  cardLast4: string;
}

export interface OrderSummary {
  id: string;
  total: number; // cents
  status: OrderStatus;
  placedAt: string; // ISO 8601
  itemCount: number;
}

export interface PaymentDetails {
  cardNumber: string;
  expMonth: number;
  expYear: number;
  cvc: string;
  nameOnCard: string;
}

export interface CheckoutValidateRequest {
  shippingAddress: Address;
  payment: Pick<PaymentDetails, "cardNumber" | "expMonth" | "expYear">;
}

export interface CheckoutValidateResponse {
  valid: boolean;
  errors?: Record<string, string>;
}

export interface CheckoutSubmitRequest {
  shippingAddress: Address;
  payment: PaymentDetails;
}

export interface CheckoutSubmitResponse {
  order: Order;
}

// -----------------------------------------------------------------------------
// Home / categories aggregation (storefront-api BFF)
// -----------------------------------------------------------------------------

export interface HomeResponse {
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  categories: Category[];
}

export interface ProductDetailResponse {
  product: Product;
  related: Product[];
}

export interface SearchResponse {
  results: Product[];
  total: number;
  query: string;
}

// -----------------------------------------------------------------------------
// Errors
// -----------------------------------------------------------------------------

export interface ApiError {
  code: string;
  message: string;
  status: number;
}
