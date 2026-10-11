import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  icon: Icon,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-display font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5',
    md: 'text-sm px-4 py-2 rounded-xl gap-2',
    lg: 'text-base px-6 py-2.5 rounded-xl gap-2.5',
  };

  const variantStyles = {
    primary:
      'bg-lime text-plum-900 hover:bg-lime-hover hover:shadow-lime-glow focus:ring-lime active:translate-y-0.5',
    secondary:
      'bg-plum-900 text-ivory hover:bg-plum-800 focus:ring-plum-900 active:translate-y-0.5 dark:bg-plum-800 dark:hover:bg-plum-700',
    outline:
      'border border-canvas-border bg-white dark:bg-charcoal-800 text-charcoal dark:text-ivory hover:border-plum-900 dark:hover:border-lime hover:bg-ivory-200 dark:hover:bg-charcoal-700 focus:ring-plum-700',
    ghost:
      'bg-transparent text-charcoal dark:text-ivory hover:bg-plum-900/5 dark:hover:bg-white/5 focus:ring-plum-700',
    danger:
      'bg-coral text-white hover:bg-coral-dark focus:ring-coral shadow-sm active:translate-y-0.5',
    teal:
      'bg-teal text-plum-900 hover:bg-teal-dark focus:ring-teal active:translate-y-0.5',
    lavender:
      'bg-lavender text-plum-900 hover:bg-lavender-dark focus:ring-lavender active:translate-y-0.5',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : Icon ? (
        <Icon className="w-4 h-4 flex-shrink-0" />
      ) : null}
      {children}
    </button>
  );
}
