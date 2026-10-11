import React from 'react';
import Pagination from './Pagination';
import Skeleton from './Skeleton';
import EmptyState from './EmptyState';

export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  emptyState,
  rowKey = 'id',
  onRowClick,
  pagination,
  className = '',
}) {
  if (loading) {
    return (
      <div className={`rounded-2xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] overflow-hidden p-6 space-y-4 ${className}`}>
        <Skeleton variant="table-row" count={5} />
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={`rounded-2xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] overflow-hidden p-6 ${className}`}>
        {emptyState || <EmptyState />}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] overflow-hidden shadow-card ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13.5px] border-collapse">
          <thead>
            <tr className="border-b border-canvas-border dark:border-charcoal-700/80 bg-ivory-100/70 dark:bg-charcoal-900/60 font-mono text-[12.5px] uppercase tracking-wider text-muted dark:text-muted-light select-none">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`py-3.5 px-4 font-bold ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-canvas-border/70 dark:divide-charcoal-700/60 font-sans">
            {data.map((row, rowIdx) => {
              const key = row[rowKey] || rowIdx;
              return (
                <tr
                  key={key}
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-lime/5 dark:hover:bg-lime/10' : 'hover:bg-ivory-100/50 dark:hover:bg-charcoal-800/50'
                  }`}
                >
                  {columns.map((col, colIdx) => {
                    const val = row[col.key];
                    return (
                      <td
                        key={col.key || colIdx}
                        className={`py-3.5 px-4 text-[13.5px] leading-snug ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        } ${col.cellClassName || ''}`}
                      >
                        {col.render ? col.render(val, row, rowIdx) : val ?? '—'}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="p-4 border-t border-canvas-border dark:border-charcoal-700/80 bg-ivory-50/50 dark:bg-charcoal-900/40">
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.perPage}
            onPageChange={pagination.onPageChange}
          />
        </div>
      )}
    </div>
  );
}
