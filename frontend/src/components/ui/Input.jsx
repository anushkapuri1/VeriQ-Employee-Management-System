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
          className="block text-[13.5px] font-semibold tracking-wide text-charcoal-700 dark:text-ivory-200"
        >
          {label}
          {required && <span className="text-coral ml-1 font-bold">*</span>}
        </label>
      )}

      <div className="relative rounded-xl">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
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
            mono ? 'font-mono text-[13.5px]' : 'text-[14px]'
          } ${className}`}
          {...props}
        />
      </div>

      {error ? (
        <p className="text-[12.5px] font-medium text-coral flex items-center gap-1 animate-fade-in">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[12.5px] text-muted dark:text-muted-light">{helperText}</p>
      ) : null}
    </div>
  );
}
