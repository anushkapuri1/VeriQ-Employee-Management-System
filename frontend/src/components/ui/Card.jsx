import React from 'react';

export default function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  dark = false,
  highlight = false,
  noPadding = false,
  ...props
}) {
  const bgStyles = dark
    ? 'bg-plum-900 text-ivory border-plum-800 shadow-plum-glow'
    : 'veri-card';

  const highlightBorder = highlight ? 'border-lime' : '';

  return (
    <div
      className={`rounded-2xl p-6 ${bgStyles} ${highlightBorder} ${className}`}
      {...props}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            {title && (
              <h3
                className={`font-display text-[17px] font-bold tracking-tight ${
                  dark ? 'text-ivory' : 'text-charcoal-900 dark:text-ivory'
                }`}
              >
                {title}
              </h3>
            )}
            {subtitle && (
              <p className={`text-[13px] mt-0.5 leading-relaxed ${dark ? 'text-muted-light' : 'text-muted dark:text-muted-light'}`}>
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '-m-6' : ''}>{children}</div>
    </div>
  );
}
