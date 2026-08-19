import type { Cart } from "@easyshop/shared";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  ButtonLink,
  Card,
  CardBody,
  EmptyState,
  InlineAlert,
  Input,
  QuantityStepper,
  Skeleton,
} from "../../components/ui";
import { formatPrice } from "../../lib/format";
import { useCart } from "./CartProvider";

export function CartPage() {
  const { cart, loading, updateItem, removeItem, applyPromo } = useCart();
  const [busyLine, setBusyLine] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);

  async function mutate(productId: string, action: () => Promise<void>) {
    setBusyLine(productId);
    setError(undefined);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your cart.");
    } finally {
      setBusyLine(undefined);
    }
  }

  if (loading && !cart) {
    return (
      <div className="page py-8">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="page py-16" data-dt-page="cart" data-dt-cart-count={0}>
        <EmptyState
          title="Your cart is empty"
          message="Nothing here yet. Browse the catalog and add something you like."
          actionLabel="Start shopping"
          actionTo="/"
        />
      </div>
    );
  }

  return (
    <div
      className="page py-8"
      data-dt-page="cart"
      data-dt-cart-count={cart.lines.reduce((sum, line) => sum + line.quantity, 0)}
      data-dt-cart-lines={cart.lines.length}
      data-dt-cart-total={(cart.total / 100).toFixed(2)}
    >
      <h1 className="text-2xl font-semibold tracking-tight">Your cart</h1>

      {error && (
        <div className="mt-4" data-dt-error="cart">
          <InlineAlert>{error}</InlineAlert>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {cart.lines.map((line) => (
            <li
              key={line.id}
              className="flex gap-4 py-5"
              data-dt-region="cart-line"
              data-dt-product-slug={line.slug}
              data-dt-quantity={line.quantity}
            >
              <Link to={`/p/${line.slug}`} className="shrink-0">
                <img
                  src={line.image}
                  alt={line.name}
                  width={800}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  className="h-24 w-24 rounded-lg border border-slate-200 object-cover"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex justify-between gap-4">
                  <Link to={`/p/${line.slug}`} className="text-sm font-medium hover:text-accent-700">
                    {line.name}
                  </Link>
                  <span className="whitespace-nowrap text-sm font-semibold">
                    {formatPrice(line.lineTotal)}
                  </span>
                </div>
                <p className="text-sm text-slate-500">{formatPrice(line.unitPrice)} each</p>

                <div className="mt-auto flex items-center gap-3">
                  <QuantityStepper
                    value={line.quantity}
                    disabled={busyLine === line.productId}
                    onChange={(next) =>
                      void mutate(line.productId, () => updateItem(line.productId, next))
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busyLine === line.productId}
                    onClick={() => void mutate(line.productId, () => removeItem(line.productId))}
                    data-dtname="Cart: remove line"
                    data-dt-product-slug={line.slug}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <OrderSummary cart={cart} onApplyPromo={applyPromo} />
      </div>
    </div>
  );
}

function OrderSummary({
  cart,
  onApplyPromo,
}: {
  cart: Cart;
  onApplyPromo: (code: string) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | undefined>(undefined);

  async function submitPromo(event: FormEvent) {
    event.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setPromoError(undefined);
    try {
      await onApplyPromo(code.trim().toUpperCase());
      setCode("");
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : "That promo code is not valid.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="lg:sticky lg:top-24">
      <CardBody className="space-y-5">
        <h2 className="text-base font-semibold">Order summary</h2>

        <form onSubmit={submitPromo} className="space-y-2">
          <div className="flex items-end gap-2">
            <Input
              label="Promo code"
              placeholder="SAVE10"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              error={promoError}
              className="uppercase"
            />
            <Button
              type="submit"
              variant="secondary"
              loading={busy}
              className="shrink-0"
              data-dtname="Cart: apply promo code"
            >
              Apply
            </Button>
          </div>
          {cart.promoCode && !promoError && (
            <p className="text-xs text-emerald-700">Code {cart.promoCode} applied.</p>
          )}
        </form>

        <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm">
          <Row label="Subtotal" value={formatPrice(cart.subtotal)} />
          {cart.discount > 0 && (
            <Row label="Discount" value={`−${formatPrice(cart.discount)}`} tone="positive" />
          )}
          <Row
            label="Shipping"
            value={cart.shipping === 0 ? "Free" : formatPrice(cart.shipping)}
          />
          <Row label="Tax" value={formatPrice(cart.tax)} />
          <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd id="cart-total" data-dt-cart-total={(cart.total / 100).toFixed(2)}>
              {formatPrice(cart.total)}
            </dd>
          </div>
        </dl>

        <ButtonLink to="/checkout" size="lg" fullWidth data-dtname="Cart: checkout">
          Checkout
        </ButtonLink>
        <p className="text-center text-xs text-slate-500">
          Demo store — no payment is ever taken.
        </p>
      </CardBody>
    </Card>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "positive";
}) {
  return (
    <div className="flex justify-between">
      <dt className="text-slate-600">{label}</dt>
      <dd className={tone === "positive" ? "text-emerald-700" : "text-slate-900"}>{value}</dd>
    </div>
  );
}
