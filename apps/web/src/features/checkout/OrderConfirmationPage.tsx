import { Link, useParams } from "react-router-dom";
import {
  Badge,
  ButtonLink,
  Card,
  CardBody,
  ErrorState,
  Skeleton,
  SkeletonText,
} from "../../components/ui";
import { formatDate, formatPrice } from "../../lib/format";
import { useAsyncData } from "../../lib/hooks";
import { fetchOrder } from "./api";

export function OrderConfirmationPage() {
  const { orderId = "" } = useParams();
  const { data: order, error, loading, reload } = useAsyncData(
    (signal) => fetchOrder(orderId, signal),
    [orderId],
  );

  if (error && !loading) {
    return (
      <div id="page-order-confirmation" className="es-page es-page-order-confirmation page py-16" data-order-id={orderId}>
        <ErrorState title="Order not found" message={error.message} onRetry={reload} />
      </div>
    );
  }

  return (
    // #page-order-confirmation / .es-conversion-purchase mark the one page that
    // means a completed purchase — key the conversion goal on either.
    <div
      id="page-order-confirmation"
      className="es-page es-page-order-confirmation es-conversion-purchase page py-10"
      data-order-id={orderId}
      data-order-total={order ? (order.total / 100).toFixed(2) : undefined}
      data-order-lines={order?.lines.length}
    >
      <div className="mx-auto max-w-3xl">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
            Order confirmed
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Thanks for your order</h1>
          <p className="mt-2 text-slate-600">
            Order <span id="order-id" className="es-order-id font-mono font-medium">{orderId}</span> — a confirmation email is
            on its way (not really; this is a demo).
          </p>
        </div>

        <Card className="mt-8">
          <CardBody className="space-y-6">
            {loading || !order ? (
              <>
                <Skeleton className="h-5 w-40" />
                <SkeletonText lines={4} />
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">Order details</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Placed {formatDate(order.placedAt)}
                    </p>
                  </div>
                  <Badge tone="success">{order.status}</Badge>
                </div>

                <ul className="divide-y divide-slate-200 border-y border-slate-200">
                  {order.lines.map((line) => (
                    <li key={line.id} className="flex items-center gap-4 py-4">
                      <Link to={`/p/${line.slug}`}>
                        <img
                          src={line.image}
                          alt={line.name}
                          width={800}
                          height={800}
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
                        />
                      </Link>
                      <div className="flex-1">
                        <Link to={`/p/${line.slug}`} className="text-sm font-medium hover:underline">
                          {line.name}
                        </Link>
                        <p className="text-sm text-slate-500">Qty {line.quantity}</p>
                      </div>
                      <span className="text-sm font-semibold">{formatPrice(line.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-medium text-slate-500">Shipping to</h3>
                    <address className="mt-2 not-italic text-sm text-slate-800">
                      {order.shippingAddress.fullName}
                      <br />
                      {order.shippingAddress.line1}
                      <br />
                      {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                      {order.shippingAddress.postalCode}
                    </address>
                    <p className="mt-3 text-sm text-slate-500">
                      Paid with card ending {order.cardLast4}
                    </p>
                  </div>

                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Subtotal</dt>
                      <dd>{formatPrice(order.subtotal)}</dd>
                    </div>
                    {order.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <dt>Discount</dt>
                        <dd>−{formatPrice(order.discount)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Shipping</dt>
                      <dd>{order.shipping === 0 ? "Free" : formatPrice(order.shipping)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Tax</dt>
                      <dd>{formatPrice(order.tax)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
                      <dt>Total</dt>
                      <dd id="order-total" className="es-order-total" data-order-total={(order.total / 100).toFixed(2)}>
                        {formatPrice(order.total)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </>
            )}
          </CardBody>
        </Card>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/" className="es-keep-shopping">
            Keep shopping
          </ButtonLink>
          <ButtonLink to="/account/orders" variant="secondary" className="es-view-order-history">
            View order history
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
