import React from 'react';
import Skeleton from './Skeleton';

export default function LoadingState({
  variant = 'cards',
  count = 4,
  className = '',
}) {
  if (variant === 'table') {
    return (
      <div className={`space-y-3 p-6 bg-white dark:bg-[#181620] rounded-2xl border border-canvas-border dark:border-[#2B2738] ${className}`}>
        <Skeleton className="h-6 w-1/3 mb-4" />
        <Skeleton variant="table-row" count={count} />
      </div>
    );
  }

  if (variant === 'chart') {
    return (
      <div className={`p-6 bg-white dark:bg-[#181620] rounded-2xl border border-canvas-border dark:border-[#2B2738] space-y-4 ${className}`}>
        <Skeleton className="h-5 w-1/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="p-5 bg-white dark:bg-[#181620] rounded-2xl border border-canvas-border dark:border-[#2B2738] space-y-3"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-8 w-8 rounded-xl" />
          </div>
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      ))}
    </div>
  );
}
