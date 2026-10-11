import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button';

export default function ErrorState({
  title = 'Failed to load data',
  message = 'An error occurred while connecting to the server. Please verify your connection or try again.',
  onRetry,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-coral/30 bg-coral/5 dark:bg-coral/10 ${className}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-coral/15 text-coral flex items-center justify-center mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h4 className="font-display text-base font-bold text-charcoal-900 dark:text-ivory mb-1">
        {title}
      </h4>
      <p className="text-xs text-muted max-w-md mb-5 leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} icon={RefreshCw}>
          Retry Request
        </Button>
      )}
    </div>
  );
}
