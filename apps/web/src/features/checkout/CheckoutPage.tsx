import type { Address, PaymentDetails } from "@easyshop/shared";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  InlineAlert,
  Input,
  Select,
} from "../../components/ui";
import { formatPrice } from "../../lib/format";
import { useCart } from "../cart";
import { submitCheckout, validateCheckout } from "./api";
import { STEPS, fieldErrors, initialAddress, initialPayment, type Step } from "./types";

/**
 * Three steps in one route: shipping -> payment -> review. `validate` runs on
 * the way out of the payment step; `submit` is the single slow call that
 * fans out cart -> catalog -> payment-sim, and is the one allowed to fail
 * (402 decline / 500) — the shopper gets a message, never a blank screen.
 */
export function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, loading, clearLocal } = useCart();

  const [step, setStep] = useState<Step>("shipping");
  const [address, setAddress] = useState<Address>(initialAddress);
  const [payment, setPayment] = useState<PaymentDetails>(initialPayment);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  if (!loading && (!cart || cart.lines.length === 0) && !busy) {
    return (
      <div className="page py-16" data-dt-page="checkout" data-dt-checkout-step="empty">
        <EmptyState
          title="Nothing to check out"
          message="Your cart is empty. Add something first and come back."
          actionLabel="Browse products"
          actionTo="/"
        />
      </div>
    );
  }

  async function goToReview(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setSubmitError(undefined);
    try {
      const result = await validateCheckout({
        shippingAddress: address,
        payment: {
          cardNumber: payment.cardNumber,
          expMonth: payment.expMonth,
          expYear: payment.expYear,
        },
      });
      if (result.valid) {
        setErrors({});
        setStep("review");
      } else {
        setErrors(fieldErrors(result.errors));
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not validate your details.");
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    setBusy(true);
    setSubmitError(undefined);
    try {
      const { order } = await submitCheckout({ shippingAddress: address, payment });
      clearLocal();
      navigate(`/order/${order.id}`, { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Your payment could not be processed. No charge was made.",
      );
      setBusy(false);
    }
  }

  return (
    <div
      className="page py-8"
      data-dt-page="checkout"
      data-dt-checkout-step={step}
      data-dt-cart-lines={cart?.lines.length}
      data-dt-cart-total={cart ? (cart.total / 100).toFixed(2) : undefined}
    >
      <h1 className="text-2xl font-semibold tracking-tight">Checkout</h1>
      <StepIndicator current={step} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          {submitError && (
            <div data-dt-error="checkout-submit">
              <InlineAlert>{submitError}</InlineAlert>
            </div>
          )}

          {step === "shipping" && (
            <ShippingStep
              address={address}
              errors={errors}
              onChange={setAddress}
              onNext={() => setStep("payment")}
            />
          )}

          {step === "payment" && (
            <PaymentStep
              payment={payment}
              errors={errors}
              busy={busy}
              onChange={setPayment}
              onBack={() => setStep("shipping")}
              onSubmit={goToReview}
            />
          )}

          {step === "review" && (
            <ReviewStep
              address={address}
              payment={payment}
              busy={busy}
              onBack={() => setStep("payment")}
              onPlaceOrder={() => void placeOrder()}
            />
          )}
        </div>

        <Card className="lg:sticky lg:top-24" data-dt-region="order-summary">
          <CardBody className="space-y-4">
            <h2 className="text-base font-semibold">Order summary</h2>
            <ul className="space-y-3 text-sm">
              {(cart?.lines ?? []).map((line) => (
                <li key={line.id} className="flex justify-between gap-3">
                  <span className="text-slate-600">
                    {line.name} × {line.quantity}
                  </span>
                  <span className="whitespace-nowrap">{formatPrice(line.lineTotal)}</span>
                </li>
              ))}
            </ul>
            {cart && (
              <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Subtotal</dt>
                  <dd>{formatPrice(cart.subtotal)}</dd>
                </div>
                {cart.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <dt>Discount</dt>
                    <dd>−{formatPrice(cart.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-600">Shipping</dt>
                  <dd>{cart.shipping === 0 ? "Free" : formatPrice(cart.shipping)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Tax</dt>
                  <dd>{formatPrice(cart.tax)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>{formatPrice(cart.total)}</dd>
                </div>
              </dl>
            )}
            <Link
              to="/cart"
              className="block text-center text-sm text-accent-700 hover:underline"
              data-dtname="Checkout: edit cart"
            >
              Edit cart
            </Link>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function StepIndicator({ current }: { current: Step }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);

  return (
    <ol className="mt-6 flex items-center gap-3 text-sm">
      {STEPS.map((s, index) => {
        const state = index < currentIndex ? "done" : index === currentIndex ? "active" : "todo";
        return (
          <li key={s.id} className="flex items-center gap-3">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                state === "active"
                  ? "bg-accent-600 text-white"
                  : state === "done"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {index + 1}
            </span>
            <span className={state === "todo" ? "text-slate-400" : "font-medium text-slate-900"}>
              {s.label}
            </span>
            {index < STEPS.length - 1 && <span className="h-px w-8 bg-slate-300" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function ShippingStep({
  address,
  errors,
  onChange,
  onNext,
}: {
  address: Address;
  errors: Record<string, string>;
  onChange: (next: Address) => void;
  onNext: () => void;
}) {
  function set<K extends keyof Address>(key: K, value: Address[K]) {
    onChange({ ...address, [key]: value });
  }

  return (
    <Card>
      <CardBody>
        <h2 className="text-base font-semibold">Shipping address</h2>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            onNext();
          }}
        >
          <div className="sm:col-span-2">
            <Input
              label="Full name"
              required
              value={address.fullName}
              error={errors.fullName}
              onChange={(e) => set("fullName", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Address"
              required
              value={address.line1}
              error={errors.line1}
              onChange={(e) => set("line1", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Apartment, suite (optional)"
              value={address.line2 ?? ""}
              onChange={(e) => set("line2", e.target.value)}
            />
          </div>
          <Input
            label="City"
            required
            value={address.city}
            error={errors.city}
            onChange={(e) => set("city", e.target.value)}
          />
          <Input
            label="State"
            required
            value={address.state}
            error={errors.state}
            onChange={(e) => set("state", e.target.value)}
          />
          <Input
            label="Postal code"
            required
            value={address.postalCode}
            error={errors.postalCode}
            onChange={(e) => set("postalCode", e.target.value)}
          />
          <Select
            label="Country"
            value={address.country}
            onChange={(e) => set("country", e.target.value)}
          >
            <option value="US">United States</option>
            <option value="CA">Canada</option>
            <option value="GB">United Kingdom</option>
            <option value="AU">Australia</option>
          </Select>
          <div className="sm:col-span-2">
            <Input
              label="Phone (optional)"
              value={address.phone ?? ""}
              onChange={(e) => set("phone", e.target.value)}
            />
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" size="lg" data-dtname="Checkout: continue to payment">
              Continue to payment
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function PaymentStep({
  payment,
  errors,
  busy,
  onChange,
  onBack,
  onSubmit,
}: {
  payment: PaymentDetails;
  errors: Record<string, string>;
  busy: boolean;
  onChange: (next: PaymentDetails) => void;
  onBack: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  function set<K extends keyof PaymentDetails>(key: K, value: PaymentDetails[K]) {
    onChange({ ...payment, [key]: value });
  }

  const years = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() + i);

  return (
    <Card>
      <CardBody>
        <h2 className="text-base font-semibold">Payment</h2>
        <p className="mt-1 text-sm text-slate-500">
          Test card only — 4242 4242 4242 4242 is prefilled. Nothing is ever charged.
        </p>

        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
          <div className="sm:col-span-2">
            <Input
              label="Name on card"
              required
              value={payment.nameOnCard}
              error={errors.nameOnCard}
              onChange={(e) => set("nameOnCard", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Card number"
              required
              inputMode="numeric"
              autoComplete="cc-number"
              value={payment.cardNumber}
              error={errors.cardNumber}
              onChange={(e) => set("cardNumber", e.target.value.replace(/[^\d]/g, ""))}
            />
          </div>
          <Select
            label="Expiry month"
            value={payment.expMonth}
            error={errors.expiry}
            onChange={(e) => set("expMonth", Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
              <option key={month} value={month}>
                {String(month).padStart(2, "0")}
              </option>
            ))}
          </Select>
          <Select
            label="Expiry year"
            value={payment.expYear}
            onChange={(e) => set("expYear", Number(e.target.value))}
          >
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </Select>
          <Input
            label="CVC"
            required
            inputMode="numeric"
            maxLength={4}
            value={payment.cvc}
            error={errors.cvc}
            onChange={(e) => set("cvc", e.target.value.replace(/[^\d]/g, ""))}
          />

          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" size="lg" loading={busy} data-dtname="Checkout: review order">
              Review order
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onBack}
              disabled={busy}
              data-dtname="Checkout: back to shipping"
            >
              Back
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function ReviewStep({
  address,
  payment,
  busy,
  onBack,
  onPlaceOrder,
}: {
  address: Address;
  payment: PaymentDetails;
  busy: boolean;
  onBack: () => void;
  onPlaceOrder: () => void;
}) {
  return (
    <Card>
      <CardBody className="space-y-6">
        <h2 className="text-base font-semibold">Review and place order</h2>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium text-slate-500">Ships to</h3>
            <address className="mt-2 not-italic text-sm text-slate-800">
              {address.fullName}
              <br />
              {address.line1}
              {address.line2 ? (
                <>
                  <br />
                  {address.line2}
                </>
              ) : null}
              <br />
              {address.city}, {address.state} {address.postalCode}
              <br />
              {address.country}
            </address>
          </div>

          <div>
            <h3 className="text-sm font-medium text-slate-500">Pays with</h3>
            <p className="mt-2 text-sm text-slate-800">
              Card ending {payment.cardNumber.slice(-4)}
              <br />
              Expires {String(payment.expMonth).padStart(2, "0")}/{payment.expYear}
              <br />
              {payment.nameOnCard}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button size="lg" loading={busy} onClick={onPlaceOrder} data-dtname="Checkout: place order">
            Place order
          </Button>
          <Button variant="ghost" onClick={onBack} disabled={busy} data-dtname="Checkout: back to payment">
            Back
          </Button>
        </div>
        <p className="text-xs text-slate-500">
          Placing the order can take a few seconds — payment authorization is deliberately slow in
          this demo.
        </p>
      </CardBody>
    </Card>
  );
}
