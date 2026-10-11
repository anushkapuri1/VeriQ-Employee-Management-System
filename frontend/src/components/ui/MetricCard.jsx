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
  // Light theme pastel panel variants (inspired by Reference 2)
  // In dark theme, seamlessly adapts to dark charcoal with glowing accents (Reference 1)
  const variantStyles = {
    default: {
      card: 'bg-white dark:bg-[#181620] border-canvas-border dark:border-[#2B2738]',
      title: 'text-muted-dark dark:text-muted-light',
      value: 'text-charcoal-900 dark:text-ivory',
      iconBox: 'bg-plum-900/5 text-plum-900 dark:bg-lime/10 dark:text-lime border border-plum-900/10 dark:border-lime/20',
      badge: 'bg-charcoal/5 text-charcoal-700 dark:bg-white/10 dark:text-ivory-200',
    },
    mint: {
      card: 'bg-[#EBF8F5] dark:bg-[#181620] border-[#B8ECE2] dark:border-teal/30',
      title: 'text-[#166E61] dark:text-teal-light',
      value: 'text-[#0D4B42] dark:text-teal',
      iconBox: 'bg-[#C7F2EA] text-[#0D6D60] dark:bg-teal/20 dark:text-teal border border-[#96E5D7] dark:border-teal/30',
      badge: 'bg-[#D2F6EF] text-[#0C6E61] dark:bg-teal/20 dark:text-teal',
    },
    yellow: {
      card: 'bg-[#F8FCE6] dark:bg-[#181620] border-[#E1F77A] dark:border-lime/30',
      title: 'text-[#566810] dark:text-lime-light',
      value: 'text-[#354007] dark:text-lime',
      iconBox: 'bg-[#ECF8A5] text-[#3B4709] dark:bg-lime/20 dark:text-lime border border-[#D7FF64] dark:border-lime/30',
      badge: 'bg-[#EFF9BE] text-[#47570A] dark:bg-lime/20 dark:text-lime',
    },
    lavender: {
      card: 'bg-[#F3EFFE] dark:bg-[#181620] border-[#D8C9FE] dark:border-lavender/30',
      title: 'text-[#5739B8] dark:text-lavender-light',
      value: 'text-[#3B228B] dark:text-lavender',
      iconBox: 'bg-[#E4D9FD] text-[#4A2CA8] dark:bg-lavender/20 dark:text-lavender border border-[#C5B0FC] dark:border-lavender/30',
      badge: 'bg-[#EADEFD] text-[#4F30B5] dark:bg-lavender/20 dark:text-lavender',
    },
    coral: {
      card: 'bg-[#FFF0ED] dark:bg-[#181620] border-[#FFC2B8] dark:border-coral/30',
      title: 'text-[#B43522] dark:text-coral-light',
      value: 'text-[#7D1D0F] dark:text-coral',
      iconBox: 'bg-[#FFDDD6] text-[#A62714] dark:bg-coral/20 dark:text-coral border border-[#FFAE9F] dark:border-coral/30',
      badge: 'bg-[#FFE2DC] text-[#A12715] dark:bg-coral/20 dark:text-coral',
    },
    dark: {
      card: 'bg-plum-950 dark:bg-[#121018] text-ivory border-plum-800 dark:border-lime/30 shadow-plum-glow',
      title: 'text-muted-light',
      value: 'text-lime',
      iconBox: 'bg-lime/20 text-lime border border-lime/40',
      badge: 'bg-lime/20 text-lime',
    },
  };

  const v = variantStyles[variant] || variantStyles.default;

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between ${
        v.card
      } ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-card-hover' : ''} ${className}`}
    >
      <div>
        {/* Top row: Title + Icon / Badge */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className={`text-[13px] sm:text-[14px] font-mono font-bold uppercase tracking-wider ${v.title}`}>
            {title}
          </span>
          <div className="flex items-center gap-1.5">
            {badge && (
              <span className={`text-[11.5px] font-mono font-bold px-2 py-0.5 rounded-full ${v.badge}`}>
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
        <div className="flex items-baseline gap-2.5 my-1">
          <span className={`font-mono text-3xl sm:text-4xl font-black tracking-tight ${v.value}`}>
            {value}
          </span>
          {trend && (
            <div
              className={`flex items-center gap-0.5 text-[11.5px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                trend.positive
                  ? 'bg-teal/15 text-teal-dark dark:text-teal'
                  : 'bg-coral/15 text-coral-dark dark:text-coral'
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

        {/* Subtitle / Context description */}
        {subtitle && (
          <p className="text-[12.5px] text-muted dark:text-muted-light mt-1 font-medium leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {/* Optional Progress Bar */}
      {progress && (
        <div className="mt-4 pt-3 border-t border-canvas-border/60 dark:border-charcoal-700/60">
          <div className="flex items-center justify-between text-2xs font-mono mb-1.5">
            <span className="text-muted">{progress.label || 'Progress'}</span>
            <span className="font-bold text-charcoal-900 dark:text-ivory">
              {progress.value}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-charcoal/10 dark:bg-charcoal-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                progress.color || 'bg-lime'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, progress.value))}%` }}
            />
          </div>
        </div>
      )}

      {/* Optional Footer Slot */}
      {footer && (
        <div className="mt-3 pt-3 border-t border-canvas-border/60 dark:border-charcoal-700/60 text-2xs font-mono">
          {footer}
        </div>
      )}
    </div>
  );
}
