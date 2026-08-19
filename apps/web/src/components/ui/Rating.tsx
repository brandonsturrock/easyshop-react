export function Rating({
  value,
  reviewCount,
  size = "sm",
}: {
  value: number;
  reviewCount?: number;
  size?: "sm" | "md";
}) {
  const rounded = Math.round(value * 2) / 2;
  const starSize = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";

  return (
    <div className="flex items-center gap-1.5">
      <div
        className="flex items-center"
        role="img"
        aria-label={`Rated ${value.toFixed(1)} out of 5`}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={starSize} fill={starFill(rounded, i)} />
        ))}
      </div>
      <span className={size === "sm" ? "text-xs text-slate-500" : "text-sm text-slate-600"}>
        {value.toFixed(1)}
        {reviewCount !== undefined && ` (${reviewCount})`}
      </span>
    </div>
  );
}

function starFill(rounded: number, index: number): "full" | "half" | "empty" {
  if (rounded >= index) return "full";
  if (rounded + 0.5 >= index) return "half";
  return "empty";
}

function Star({ className, fill }: { className: string; fill: "full" | "half" | "empty" }) {
  const color = fill === "empty" ? "text-slate-300" : "text-amber-400";
  return (
    <svg viewBox="0 0 20 20" className={`${className} ${color}`} aria-hidden="true">
      <defs>
        <linearGradient id={`half-${className.replace(/\s/g, "")}`}>
          <stop offset="50%" stopColor="currentColor" />
          <stop offset="50%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>
      <path
        fill={fill === "half" ? `url(#half-${className.replace(/\s/g, "")})` : "currentColor"}
        d="M10 1.6l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.22l-4.94 2.6.94-5.5-4-3.9 5.53-.8L10 1.6z"
      />
    </svg>
  );
}
