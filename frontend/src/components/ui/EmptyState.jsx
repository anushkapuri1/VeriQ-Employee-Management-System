import React from 'react';
import { Database } from 'lucide-react';
import Button from './Button';

export default function EmptyState({
  icon: Icon = Database,
  title = 'No records found',
  description = 'Try adjusting your search criteria or add new entries to get started.',
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-12 text-center rounded-2xl border-2 border-dashed border-canvas-border dark:border-charcoal-700 bg-ivory-50/50 dark:bg-charcoal-900/30 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-plum-900/5 dark:bg-white/5 flex items-center justify-center mb-4 text-plum-900 dark:text-lime">
        <Icon className="w-7 h-7" />
      </div>
      <h4 className="font-display text-base font-bold text-charcoal-900 dark:text-ivory mb-1">
        {title}
      </h4>
      <p className="text-xs text-muted max-w-sm mb-6 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
