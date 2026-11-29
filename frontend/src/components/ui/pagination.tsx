import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './button';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  className?: string;
}

function getPageNumbers(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit = 20,
  onPageChange,
  onLimitChange,
  className
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const pageItems = getPageNumbers(safePage, safeTotalPages);

  const startItem = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const endItem = total !== undefined ? Math.min(safePage * limit, total) : safePage * limit;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-border-subtle px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="flex items-center gap-3 text-xs text-ink-muted">
        {total !== undefined ? (
          <span>
            Showing <strong className="font-semibold text-oxford-800">{startItem}</strong>–
            <strong className="font-semibold text-oxford-800">{endItem}</strong> of{' '}
            <strong className="font-semibold text-oxford-800">{total}</strong> records
          </span>
        ) : (
          <span>
            Page <strong className="font-semibold text-oxford-800">{safePage}</strong> of{' '}
            <strong className="font-semibold text-oxford-800">{safeTotalPages}</strong>
          </span>
        )}

        {onLimitChange ? (
          <select
            aria-label="Rows per page"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="h-7 rounded-[8px] border border-border bg-white px-2 text-xs text-oxford-800 focus:border-secondary focus:outline-none"
          >
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="xs"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Prev</span>
        </Button>

        {pageItems.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`e-${idx}`} className="flex h-7 w-7 items-center justify-center text-ink-subtle">
              <MoreHorizontal className="h-3.5 w-3.5" />
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? 'page' : undefined}
              className={cn(
                'flex h-7 min-w-[28px] items-center justify-center rounded-[8px] px-2 text-xs font-semibold transition-colors',
                item === safePage
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:bg-accent hover:text-primary'
              )}
            >
              {item}
            </button>
          )
        )}

        <Button
          variant="outline"
          size="xs"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
