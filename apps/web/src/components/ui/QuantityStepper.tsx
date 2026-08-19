export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 10,
  disabled = false,
  label = "Quantity",
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div
      className="es-quantity-stepper inline-flex items-center rounded-lg border border-slate-300"
      data-quantity={value}
    >
      <StepButton
        label={`Decrease ${label.toLowerCase()}`}
        hookClass="es-quantity-decrease"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </StepButton>
      <span aria-live="polite" className="w-10 text-center text-sm font-medium">
        {value}
      </span>
      <StepButton
        label={`Increase ${label.toLowerCase()}`}
        hookClass="es-quantity-increase"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </StepButton>
    </div>
  );
}

function StepButton({
  label,
  hookClass,
  disabled,
  onClick,
  children,
}: {
  label: string;
  hookClass: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`${hookClass} h-9 w-9 text-lg leading-none text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
    >
      {children}
    </button>
  );
}
