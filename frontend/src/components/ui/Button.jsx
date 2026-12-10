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
    'inline-flex items-center justify-center font-heading font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5',
    md: 'text-xs sm:text-sm px-4 py-2 rounded-xl gap-2',
    lg: 'text-sm sm:text-base px-6 py-2.5 rounded-xl gap-2.5',
  };

  const variantStyles = {
    primary:
      'bg-brand-primary text-white hover:bg-[#0c626c] shadow-xs hover:shadow-sm focus:ring-brand-primary active:translate-y-0.5',
    secondary:
      'bg-brand-sidebar text-white hover:bg-[#144B57] focus:ring-[#0F3D48] active:translate-y-0.5',
    outline:
      'border border-brand-border dark:border-brandDark-border bg-white dark:bg-brandDark-card text-brand-text dark:text-brandDark-text hover:bg-brand-bg/50 dark:hover:bg-brandDark-cardSecondary focus:ring-brand-primary',
    ghost:
      'bg-transparent text-brand-text dark:text-brandDark-text hover:bg-brand-bg/60 dark:hover:bg-brandDark-cardSecondary focus:ring-brand-primary',
    danger:
      'bg-status-error text-white hover:bg-red-600 focus:ring-status-error shadow-xs active:translate-y-0.5',
    teal:
      'bg-[#138A83] text-white hover:bg-[#0f6f69] focus:ring-[#138A83] active:translate-y-0.5',
    cyan:
      'bg-[#22D3EE] text-[#0F3D48] font-bold hover:bg-[#06B6D4] focus:ring-[#22D3EE] active:translate-y-0.5',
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
