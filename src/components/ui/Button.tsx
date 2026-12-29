import React from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-[#2FB463] text-[#0B140E] font-semibold hover:bg-[#38C971] active:bg-[#279A54] border border-[#2FB463]/70 shadow-[0_6px_18px_-8px_rgba(47,180,99,0.65)]',
  secondary:
    'bg-[#1D2024] text-[#F2F4F6] hover:bg-[#262B31] active:bg-[#191C20] border border-[#2F353D]',
  outline:
    'bg-transparent text-[#C0C7D0] hover:text-[#F2F4F6] hover:bg-[#1D2024] border border-[#2F353D]',
  ghost:
    'bg-transparent text-[#86909C] hover:text-[#F2F4F6] hover:bg-[#1D2024] border border-transparent',
  danger:
    'bg-[#E0181B]/15 text-[#FF6B6D] hover:bg-[#E0181B] hover:text-white border border-[#E0181B]/45',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2.5 rounded-lg',
  icon: 'h-9 w-9 p-0 rounded-lg justify-center',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2FB463]/60 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
