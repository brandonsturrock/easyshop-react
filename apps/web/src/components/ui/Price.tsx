import { discountPercent, formatPrice } from "../../lib/format";
import { Badge } from "./Badge";

export function Price({
  cents,
  compareAtCents,
  size = "md",
}: {
  cents: number;
  compareAtCents?: number;
  size?: "sm" | "md" | "lg";
}) {
  const percent = discountPercent(cents, compareAtCents);
  const sizes = {
    sm: "text-sm font-semibold",
    md: "text-base font-semibold",
    lg: "text-2xl font-semibold",
  } as const;

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className={sizes[size]}>{formatPrice(cents)}</span>
      {compareAtCents && compareAtCents > cents && (
        <span className="text-sm text-slate-400 line-through">{formatPrice(compareAtCents)}</span>
      )}
      {percent !== undefined && <Badge tone="danger">-{percent}%</Badge>}
    </div>
  );
}
