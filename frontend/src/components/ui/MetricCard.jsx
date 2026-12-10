import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'default',
  badge,
  progress,
  footer,
  className = '',
  onClick,
}) {
  // Cohesive Mint & Deep Petrol Teal Card Variants
  const variantStyles = {
    default: {
      card: 'bg-white dark:bg-[#111D33] border-brand-border dark:border-brandDark-border',
      title: 'text-brand-text-secondary dark:text-brandDark-text-secondary',
      value: 'text-brand-text dark:text-white',
      iconBox: 'bg-brand-mint-light/40 text-brand-primary dark:bg-brandDark-cardSecondary dark:text-[#22D3EE]',
      badge: 'bg-brand-bg text-brand-primary dark:bg-brandDark-cardSecondary dark:text-[#22D3EE]',
    },
    mint: {
      card: 'bg-[#C8F2EC] dark:bg-[#12363D] border-[#A7E6DC] dark:border-[#1A4F59]',
      title: 'text-[#0F3D48] dark:text-[#8AE2D6]',
      value: 'text-[#0A2930] dark:text-white',
      iconBox: 'bg-[#B2EBE1] text-[#0A2930] dark:bg-[#1B5866] dark:text-[#8AE2D6]',
      badge: 'bg-[#B2EBE1] text-[#0F3D48] dark:bg-[#1B5866] dark:text-[#8AE2D6]',
    },
    aqua: {
      card: 'bg-[#56CDC1] dark:bg-[#155663] border-[#3EBFB2] dark:border-[#1E7485]',
      title: 'text-[#06282F] dark:text-[#A4F4EB]',
      value: 'text-[#052127] dark:text-white',
      iconBox: 'bg-[#40BEB2] text-[#052127] dark:bg-[#1E7485] dark:text-[#A4F4EB]',
      badge: 'bg-[#40BEB2] text-[#06282F] dark:bg-[#1E7485] dark:text-[#A4F4EB]',
    },
    softMint: {
      card: 'bg-[#D5F7F2] dark:bg-[#112F36] border-[#BCECE4] dark:border-[#174651]',
      title: 'text-[#0F3D48] dark:text-[#90E7DC]',
      value: 'text-[#0A2930] dark:text-white',
      iconBox: 'bg-[#BCECE4] text-[#0A2930] dark:bg-[#174651] dark:text-[#90E7DC]',
      badge: 'bg-[#BCECE4] text-[#0F3D48] dark:bg-[#174651] dark:text-[#90E7DC]',
    },
    deepTeal: {
      card: 'bg-[#164E63] text-white border-[#1E6580]',
      title: 'text-[#A2D9E8]',
      value: 'text-white',
      iconBox: 'bg-[#0F3D48] text-[#22D3EE]',
      badge: 'bg-[#0F3D48] text-[#22D3EE]',
    },
  };

  const v = variantStyles[variant] || variantStyles.default;

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between shadow-xs ${
        v.card
      } ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-card-hover' : ''} ${className}`}
    >
      <div>
        {/* Top row: Title + Icon / Badge */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className={`text-[12.5px] font-semibold tracking-tight ${v.title}`}>
            {title}
          </span>
          <div className="flex items-center gap-1.5">
            {badge && (
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${v.badge}`}>
                {badge}
              </span>
            )}
            {Icon && (
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${v.iconBox}`}>
                <Icon className="w-4 h-4" />
              </div>
            )}
          </div>
        </div>

        {/* Big Metric Typography */}
        <div className="flex items-baseline gap-2.5 my-1.5">
          <span className={`font-heading text-3xl sm:text-4xl font-black tracking-tight ${v.value}`}>
            {value}
          </span>
          {trend && (
            <div
              className={`flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                trend.positive
                  ? 'bg-status-success/15 text-status-success'
                  : 'bg-status-error/15 text-status-error'
              }`}
            >
              {trend.positive ? (
                <TrendingUp className="w-3 h-3 stroke-[2.5]" />
              ) : (
                <TrendingDown className="w-3 h-3 stroke-[2.5]" />
              )}
              <span>{trend.value}</span>
            </div>
          )}
        </div>

        {/* Subtitle */}
        {subtitle && (
          <p className="text-[12px] text-brand-text-secondary dark:text-brandDark-text-secondary mt-1 font-medium leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {/* Optional Progress Bar */}
      {progress && (
        <div className="mt-4 pt-3 border-t border-brand-border/60 dark:border-brandDark-border/60">
          <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
            <span className="text-brand-text-secondary">{progress.label || 'Integrity'}</span>
            <span className="font-bold text-brand-text dark:text-white">
              {progress.value}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-primary dark:bg-[#22D3EE] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, progress.value))}%` }}
            />
          </div>
        </div>
      )}

      {/* Optional Footer */}
      {footer && (
        <div className="mt-3 pt-3 border-t border-brand-border/60 dark:border-brandDark-border/60 text-xs">
          {footer}
        </div>
      )}
    </div>
  );
}
