import React from 'react';

export default function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = '',
  noPadding = false,
  headerExtra,
}) {
  return (
    <div
      className={`rounded-2xl border border-canvas-border dark:border-[#2B2738] bg-white dark:bg-[#181620] shadow-card transition-all duration-200 overflow-hidden flex flex-col justify-between ${className}`}
    >
      {(title || subtitle || action || headerExtra) && (
        <div className="p-5 pb-3 border-b border-canvas-border/80 dark:border-charcoal-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              {title && (
                <h3 className="font-display text-sm sm:text-base font-bold text-charcoal-900 dark:text-ivory tracking-tight">
                  {title}
                </h3>
              )}
              {headerExtra}
            </div>
            {subtitle && (
              <p className="text-xs text-muted dark:text-muted-light mt-0.5 font-normal">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="flex items-center gap-2 flex-shrink-0">{action}</div>}
        </div>
      )}

      <div className={`flex-1 ${noPadding ? '' : 'p-5'}`}>{children}</div>
    </div>
  );
}
