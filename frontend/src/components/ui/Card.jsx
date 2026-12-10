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
    ? 'bg-[#164E63] text-white border-[#1E6580] shadow-md'
    : 'bg-white dark:bg-brandDark-card text-brand-text dark:text-brandDark-text border border-brand-border dark:border-brandDark-border shadow-xs';

  const highlightBorder = highlight ? 'border-brand-primary dark:border-[#22D3EE] ring-1 ring-brand-primary/20' : '';

  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 transition-all duration-200 ${bgStyles} ${highlightBorder} ${className}`}
      {...props}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            {title && (
              <h3
                className={`font-heading text-base sm:text-lg font-bold tracking-tight ${
                  dark ? 'text-white' : 'text-brand-text dark:text-white'
                }`}
              >
                {title}
              </h3>
            )}
            {subtitle && (
              <p className={`text-xs mt-0.5 leading-relaxed ${dark ? 'text-[#A2D9E8]' : 'text-brand-text-secondary dark:text-brandDark-text-secondary'}`}>
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '-m-5 sm:-m-6' : ''}>{children}</div>
    </div>
  );
}
