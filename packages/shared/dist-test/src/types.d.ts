export interface Product {
    id: string;
    slug: string;
    name: string;
    categoryId: string;
    price: number;
    compareAtPrice?: number;
    rating: number;
    reviewCount: number;
    shortDescription: string;
    description: string;
    specs: Record<string, string>;
    tags: string[];
    inStock: boolean;
    image: string;
}
export interface Category {
    id: string;
    slug: string;
    name: string;
    description: string;
    heroImage: string;
    productCount: number;
}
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
export interface CartLine {
    id: string;
    productId: string;
    slug: string;
    name: string;
    image: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
}
export interface Cart {
    id: string;
    lines: CartLine[];
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    total: number;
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
export interface LoginResponse extends AuthSession {
}
export interface SessionResponse {
    authenticated: boolean;
    user?: User;
}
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
    id: string;
    sessionId: string;
    lines: CartLine[];
    subtotal: number;
    discount: number;
    shipping: number;
    tax: number;
    total: number;
    status: OrderStatus;
    placedAt: string;
    shippingAddress: Address;
    cardLast4: string;
}
export interface OrderSummary {
    id: string;
    total: number;
    status: OrderStatus;
    placedAt: string;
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
export interface ApiError {
    code: string;
    message: string;
    status: number;
}
