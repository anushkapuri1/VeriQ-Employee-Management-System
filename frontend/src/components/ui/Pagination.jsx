import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  onPageChange,
  itemsPerPage,
}) {
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-2 text-[13px] text-muted dark:text-muted-light">
      <div>
        Showing <span className="font-semibold text-charcoal dark:text-ivory">{startItem}</span> to{' '}
        <span className="font-semibold text-charcoal dark:text-ivory">{endItem}</span> of{' '}
        <span className="font-semibold text-charcoal dark:text-ivory">{totalItems}</span> records
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter(
            (p) =>
              p === 1 ||
              p === totalPages ||
              (p >= currentPage - 1 && p <= currentPage + 1)
          )
          .map((page, idx, array) => {
            const showEllipsis = idx > 0 && page - array[idx - 1] > 1;
            return (
              <React.Fragment key={page}>
                {showEllipsis && <span className="px-1 text-muted">...</span>}
                <button
                  onClick={() => onPageChange(page)}
                  className={`w-8 h-8 rounded-lg font-mono font-medium transition-colors ${
                    currentPage === page
                      ? 'bg-plum-900 text-lime font-bold shadow-sm'
                      : 'border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory hover:bg-ivory-200 dark:hover:bg-charcoal-700'
                  }`}
                >
                  {page}
                </button>
              </React.Fragment>
            );
          })}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="p-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory disabled:opacity-40 disabled:cursor-not-allowed hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
          aria-label="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
