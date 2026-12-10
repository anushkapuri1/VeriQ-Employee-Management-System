import React from 'react';

export default function Badge({ children, variant = 'neutral', size = 'sm', className = '' }) {
  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider',
    md: 'text-xs px-3 py-1 rounded-full font-semibold tracking-wide',
  };

  const variantStyles = {
    // Quality & Validity (Mint/Teal)
    teal: 'bg-[#E6F8F5] text-[#0D9488] dark:bg-[#12363D] dark:text-[#5EEAD4] border border-[#A7E6DC] dark:border-[#1E7485]',
    valid: 'bg-[#E6F8F5] text-[#0D9488] dark:bg-[#12363D] dark:text-[#5EEAD4] border border-[#A7E6DC] dark:border-[#1E7485]',
    Active: 'bg-[#E6F8F5] text-[#0D9488] dark:bg-[#12363D] dark:text-[#5EEAD4] border border-[#A7E6DC] dark:border-[#1E7485]',
    Resolved: 'bg-[#E6F8F5] text-[#0D9488] dark:bg-[#12363D] dark:text-[#5EEAD4] border border-[#A7E6DC] dark:border-[#1E7485]',

    // Defects & Critical (Red/Coral)
    coral: 'bg-status-error/15 text-status-error border border-status-error/30',
    invalid: 'bg-status-error/15 text-status-error border border-status-error/30',
    Critical: 'bg-status-error/20 text-status-error border border-status-error/40 font-bold',
    High: 'bg-status-error/15 text-status-error border border-status-error/30',
    Terminated: 'bg-status-error/15 text-status-error border border-status-error/30',

    // Analytical & Warning (Cyan / Amber)
    lavender: 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E293B] dark:text-[#60A5FA] border border-[#BFDBFE] dark:border-[#334155]',
    Medium: 'bg-status-warning/15 text-status-warning border border-status-warning/30',
    Reviewed: 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E293B] dark:text-[#60A5FA] border border-[#BFDBFE] dark:border-[#334155]',

    // Cyan / Brand Accent
    lime: 'bg-[#22D3EE]/20 text-[#0F3D48] dark:text-[#22D3EE] border border-[#22D3EE]/40 font-bold',

    // Inactive & Low Severity
    muted: 'bg-brand-bg text-brand-text-secondary border border-brand-border',
    Low: 'bg-brand-bg text-brand-text-secondary border border-brand-border',
    Inactive: 'bg-brand-bg text-brand-text-secondary border border-brand-border',
    'On Leave': 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]',

    neutral: 'bg-brand-bg dark:bg-brandDark-cardSecondary text-brand-text dark:text-brandDark-text border border-brand-border dark:border-brandDark-border',
  };

  const activeVariant = variantStyles[variant] || variantStyles.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${sizeStyles[size]} ${activeVariant} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {children}
    </span>
  );
}
