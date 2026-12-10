import React from 'react';

export default function Input({
  label,
  id,
  name,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  icon: Icon,
  className = '',
  mono = false,
  ...props
}) {
  const inputId = id || name;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs sm:text-[13px] font-semibold tracking-wide text-brand-text dark:text-brandDark-text"
        >
          {label}
          {required && <span className="text-status-error ml-1 font-bold">*</span>}
        </label>
      )}

      <div className="relative rounded-xl">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-brand-text-secondary">
            <Icon className="w-4 h-4" />
          </div>
        )}

        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          className={`form-input ${Icon ? 'pl-10' : ''} ${error ? 'form-input-error' : ''} ${
            mono ? 'font-mono text-xs' : 'text-xs sm:text-sm'
          } ${className}`}
          {...props}
        />
      </div>

      {error ? (
        <p className="text-xs font-medium text-status-error flex items-center gap-1 animate-fade-in">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[11.5px] text-brand-text-secondary dark:text-brandDark-text-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
