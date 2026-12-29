import React from 'react';
import { CustomDropdown, parseOptionChildren } from './CustomDropdown';

const baseField =
  'w-full rounded-xl bg-[#121314] border border-[#2C3239] text-[13px] text-[#F2F4F6] placeholder-[#6E7781] transition-all duration-150 hover:border-[#3C4550] focus:outline-none focus:border-[#2FB463] focus:ring-2 focus:ring-[#2FB463]/20 disabled:opacity-50';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export function Input({
  label,
  error,
  leftIcon,
  rightSlot,
  className = '',
  id,
  ...props
}: InputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9AA4B0] mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 text-[#6E7781]">{leftIcon}</span>
        )}
        <input
          id={inputId}
          className={`${baseField} h-10 ${leftIcon ? 'pl-9' : 'pl-3'} ${rightSlot ? 'pr-10' : 'pr-3'} ${
            error ? 'border-[#E0181B] focus:border-[#E0181B] focus:ring-[#E0181B]/30' : ''
          } ${className}`}
          {...props}
        />
        {rightSlot && <div className="absolute right-2.5 flex items-center">{rightSlot}</div>}
      </div>
      {error && <p className="text-xs text-[#FF5A5D] mt-1">{error}</p>}
    </div>
  );
}

export interface SelectProps {
  label?: string;
  id?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
  'aria-label'?: string;
}

/**
 * Custom styled dropdown matching A-SHOP INDIA theme — zero native browser blue popups!
 * Compatible with existing <Select value={...} onChange={(e) => ...}><option .../></Select>.
 */
export function Select({
  label,
  id,
  value,
  defaultValue,
  onChange,
  disabled,
  className = '',
  children,
  'aria-label': ariaLabel,
}: SelectProps) {
  const options = parseOptionChildren(children);
  const currentVal = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? '';

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9AA4B0] mb-1.5"
        >
          {label}
        </label>
      )}
      <CustomDropdown
        value={currentVal}
        options={options}
        disabled={disabled}
        ariaLabel={ariaLabel ?? label}
        triggerClassName={className}
        onChange={(nextVal) => {
          if (!onChange) return;
          const syntheticEvent = {
            target: { value: nextVal },
            currentTarget: { value: nextVal },
          } as React.ChangeEvent<HTMLSelectElement>;
          onChange(syntheticEvent);
        }}
      />
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, className = '', id, ...props }: TextareaProps) {
  const fieldId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#9AA4B0] mb-1.5"
        >
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        className={`${baseField} p-3 min-h-[80px] resize-y ${className}`}
        {...props}
      />
    </div>
  );
}
