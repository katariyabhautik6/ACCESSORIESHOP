import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  dotColor?: string;
  hint?: string;
}

export interface CustomDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  variant?: 'default' | 'status';
  className?: string;
  triggerClassName?: string;
}

export function CustomDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  ariaLabel,
  disabled = false,
  size = 'md',
  variant = 'default',
  className = '',
  triggerClassName = '',
}: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; flipUp: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estHeight = Math.min(280, options.length * 40 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const flipUp = spaceBelow < estHeight && rect.top > estHeight;
    const menuWidth = Math.min(Math.max(rect.width, 176), window.innerWidth - 24);
    setCoords({
      top: flipUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - menuWidth - 12)),
      width: menuWidth,
      flipUp,
    });
  };

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollResize = () => updatePosition();

    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollResize, true);
    window.addEventListener('resize', onScrollResize);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollResize, true);
      window.removeEventListener('resize', onScrollResize);
    };
  }, [open]);

  const heightCls = size === 'sm' ? 'h-9 text-xs px-3' : 'h-10 text-[13px] px-3.5';

  // Optional status-tinted trigger styling
  const statusRing =
    variant === 'status' && selected?.dotColor
      ? {
          borderColor: `${selected.dotColor}66`,
          backgroundColor: `${selected.dotColor}14`,
        }
      : undefined;

  return (
    <div className={`relative inline-block w-full ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((p) => !p)}
        style={statusRing}
        className={`w-full ${heightCls} rounded-xl bg-[#121314] border border-[#2C3239] hover:border-[#2FB463]/65 text-[#F2F4F6] font-medium flex items-center justify-between gap-2 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#2FB463]/25 focus:border-[#2FB463] disabled:opacity-45 cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.06)] ${
          open ? 'border-[#2FB463] ring-2 ring-[#2FB463]/20' : ''
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.dotColor && (
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{
                backgroundColor: selected.dotColor,
                boxShadow: `0 0 8px ${selected.dotColor}80`,
              }}
            />
          )}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#86909C] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#2FB463]' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.flipUp ? undefined : coords.top,
              bottom: coords.flipUp ? window.innerHeight - coords.top : undefined,
              left: Math.max(12, coords.left),
              minWidth: coords.width,
              maxWidth: 'min(340px, calc(100vw - 24px))',
              zIndex: 9999,
            }}
            className="custom-dropdown-menu rounded-2xl bg-[#17191B] border border-[#2F353D] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)] p-1.5 max-h-[280px] overflow-y-auto animate-fade-up"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2.5 transition-all duration-120 ${
                    isSelected
                      ? 'bg-[#2FB463]/16 text-[#2FB463] font-semibold'
                      : 'text-[#E5E9EE] hover:bg-[#23282E]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {opt.dotColor ? (
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: opt.dotColor,
                          boxShadow: isSelected ? `0 0 8px ${opt.dotColor}` : 'none',
                        }}
                      />
                    ) : (
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                          isSelected ? 'bg-[#2FB463]' : 'bg-transparent'
                        }`}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#2FB463] shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Helper to extract options cleanly from standard React <option> children
 * so existing <Select><option .../></Select> usages upgrade automatically!
 */
export function parseOptionChildren(children: React.ReactNode): DropdownOption[] {
  const result: DropdownOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...parseOptionChildren((child.props as { children?: React.ReactNode }).children));
      return;
    }
    if (child.type === 'option') {
      const props = child.props as { value?: string | number; children?: React.ReactNode };
      const label =
        typeof props.children === 'string' || typeof props.children === 'number'
          ? String(props.children)
          : React.Children.toArray(props.children).join('');
      const value = props.value !== undefined ? String(props.value) : label;
      result.push({ value, label });
    }
  });
  return result;
}
