import type { ReactNode } from "react";
import { Button, ButtonLink } from "./Button";

export function EmptyState({
  title,
  message,
  actionLabel,
  actionTo,
  icon,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  actionTo?: string;
  icon?: ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-16 text-center"
      data-dt-state="empty"
    >
      {icon && <div className="mb-4 text-slate-400">{icon}</div>}
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-slate-500">{message}</p>
      {actionLabel && actionTo && (
        <ButtonLink to={actionTo} className="mt-6" data-dtname="Empty state: primary action">
          {actionLabel}
        </ButtonLink>
      )}
    </div>
  );
}

/**
 * Shown whenever an API call fails — including the injected payment/catalog
 * failures from BUILD-PLAN §5.2. The shopper always gets a message and a retry,
 * never a blank screen.
 */
export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center"
      data-dt-state="error"
      data-dt-error-message={message}
    >
      <h2 className="text-lg font-semibold text-red-900">{title}</h2>
      <p id="error-message" className="mt-2 max-w-md text-sm text-red-700">
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" className="mt-6" onClick={onRetry} data-dtname="Error state: try again">
          Try again
        </Button>
      )}
    </div>
  );
}

export function InlineAlert({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "success" | "info";
  children: ReactNode;
}) {
  const tones = {
    danger: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-accent-200 bg-accent-50 text-accent-800",
  } as const;

  return (
    <div role="alert" className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`} data-dt-alert={tone}>
      {children}
    </div>
  );
}
