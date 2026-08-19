import { Button } from "./Button";

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (pageCount <= 1) return null;

  const pages = pageNumbers(page, pageCount);

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        data-dtname="Pagination: previous"
        data-dt-page-number={page - 1}
      >
        Previous
      </Button>
      {pages.map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-slate-400">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? "page" : undefined}
            onClick={() => onPageChange(p)}
            data-dtname="Pagination: page"
            data-dt-page-number={p}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm ${
              p === page
                ? "bg-accent-600 font-medium text-white"
                : "border border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
        data-dtname="Pagination: next"
        data-dt-page-number={page + 1}
      >
        Next
      </Button>
    </nav>
  );
}

/** 1 … 4 5 6 … 12 — nulls are rendered as ellipses. */
function pageNumbers(page: number, pageCount: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    const near = Math.abs(p - page) <= 1;
    const edge = p === 1 || p === pageCount;
    if (near || edge) out.push(p);
    else if (out[out.length - 1] !== null) out.push(null);
  }
  return out;
}
