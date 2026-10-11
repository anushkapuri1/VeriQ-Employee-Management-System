import React from 'react';
import { AlertCircle } from 'lucide-react';

export default function FormField({
  label,
  error,
  helperText,
  required = false,
  children,
  className = '',
  id,
}) {
  return (
    <div className={`w-full space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="flex items-center justify-between text-xs font-semibold tracking-wide uppercase text-charcoal-700 dark:text-ivory-200"
        >
          <span>
            {label}
            {required && <span className="text-coral ml-1 font-bold">*</span>}
          </span>
        </label>
      )}

      {children}

      {error ? (
        <p className="text-xs font-medium text-coral flex items-center gap-1 animate-fade-in">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-2xs text-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
