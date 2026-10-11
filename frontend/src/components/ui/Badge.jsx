import React from 'react';

export default function Badge({ children, variant = 'neutral', size = 'sm', className = '' }) {
  const sizeStyles = {
    sm: 'text-[11.5px] px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider',
    md: 'text-[12.5px] px-3 py-1 rounded-full font-semibold tracking-wide',
  };

  const variantStyles = {
    // Quality & Validity
    teal: 'bg-teal/15 text-teal-dark dark:text-teal border border-teal/30',
    valid: 'bg-teal/15 text-teal-dark dark:text-teal border border-teal/30',
    Active: 'bg-teal/15 text-teal-dark dark:text-teal border border-teal/30',

    // Defects & Critical
    coral: 'bg-coral/15 text-coral-dark dark:text-coral border border-coral/30',
    invalid: 'bg-coral/15 text-coral-dark dark:text-coral border border-coral/30',
    Critical: 'bg-coral/20 text-coral-dark dark:text-coral border border-coral/40 font-bold',
    High: 'bg-coral/15 text-coral-dark dark:text-coral border border-coral/30',
    Terminated: 'bg-coral/15 text-coral-dark dark:text-coral border border-coral/30',

    // Analytical & TQM
    lavender: 'bg-lavender/15 text-lavender-dark dark:text-lavender border border-lavender/30',
    Medium: 'bg-lavender/15 text-lavender-dark dark:text-lavender border border-lavender/30',
    Reviewed: 'bg-lavender/15 text-lavender-dark dark:text-lavender border border-lavender/30',

    // Brand Lime & Key Metrics
    lime: 'bg-lime/25 text-plum-900 border border-lime/50 font-bold',
    Resolved: 'bg-teal/15 text-teal-dark dark:text-teal border border-teal/30',

    // Inactive & Low Severity
    muted: 'bg-muted/15 text-charcoal-700 dark:text-muted-light border border-muted/30',
    Low: 'bg-muted/15 text-charcoal-700 dark:text-muted-light border border-muted/30',
    Inactive: 'bg-muted/20 text-charcoal-700 dark:text-muted-light border border-muted/30',
    'On Leave': 'bg-lavender/15 text-lavender-dark dark:text-lavender border border-lavender/30',

    neutral: 'bg-charcoal/10 dark:bg-white/10 text-charcoal dark:text-ivory border border-canvas-border',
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
