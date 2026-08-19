import { Button } from "../../components/ui";
import { formatPrice } from "../../lib/format";

/** Price bands in cents — the API takes minPrice/maxPrice in cents. */
export const priceBands: { label: string; minPrice?: number; maxPrice?: number }[] = [
  { label: "All prices" },
  { label: `Under ${formatPrice(2500)}`, maxPrice: 2500 },
  { label: `${formatPrice(2500)} – ${formatPrice(7500)}`, minPrice: 2500, maxPrice: 7500 },
  { label: `${formatPrice(7500)} – ${formatPrice(15000)}`, minPrice: 7500, maxPrice: 15000 },
  { label: `${formatPrice(15000)} and up`, minPrice: 15000 },
];

export const ratingBands = [
  { label: "Any rating", minRating: undefined },
  { label: "4.5 and up", minRating: 4.5 },
  { label: "4.0 and up", minRating: 4 },
  { label: "3.5 and up", minRating: 3.5 },
];

export type FilterChanges = Record<string, string | undefined>;

export function FilterPanel({
  minPrice,
  maxPrice,
  minRating,
  onChange,
}: {
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  onChange: (changes: FilterChanges) => void;
}) {
  const dirty = minPrice !== undefined || maxPrice !== undefined || minRating !== undefined;

  return (
    <div className="es-filters space-y-8">
      <fieldset className="es-filter es-filter-price">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Price</legend>
        <div className="space-y-2">
          {priceBands.map((band) => (
            <Radio
              key={band.label}
              name="price"
              label={band.label}
              checked={band.minPrice === minPrice && band.maxPrice === maxPrice}
              onSelect={() =>
                onChange({
                  minPrice: band.minPrice === undefined ? undefined : String(band.minPrice),
                  maxPrice: band.maxPrice === undefined ? undefined : String(band.maxPrice),
                })
              }
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="es-filter es-filter-rating">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Rating</legend>
        <div className="space-y-2">
          {ratingBands.map((band) => (
            <Radio
              key={band.label}
              name="rating"
              label={band.label}
              checked={band.minRating === minRating}
              onSelect={() =>
                onChange({
                  minRating: band.minRating === undefined ? undefined : String(band.minRating),
                })
              }
            />
          ))}
        </div>
      </fieldset>

      {dirty && (
        <Button
          variant="ghost"
          size="sm"
          className="es-clear-filters"
          onClick={() => onChange({ minPrice: undefined, maxPrice: undefined, minRating: undefined })}
        >
          Clear all filters
        </Button>
      )}
    </div>
  );
}

function Radio({
  name,
  label,
  checked,
  onSelect,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        data-value={label}
        className={`es-filter-option es-filter-option-${name} h-4 w-4 border-slate-300 text-accent-600 focus:ring-accent-500`}
      />
      {label}
    </label>
  );
}
