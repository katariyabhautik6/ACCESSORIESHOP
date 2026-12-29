import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  accent?: 'none' | 'green' | 'red';
}

export function Card({
  children,
  className = '',
  padded = true,
  accent = 'none',
  ...props
}: CardProps) {
  const accentBorder =
    accent === 'green'
      ? 'border-[#2FB463]/40'
      : accent === 'red'
        ? 'border-[#E0181B]/40'
        : 'border-[#272C32]';

  return (
    <div
      className={`relative rounded-xl bg-[#17191B] border ${accentBorder} shadow-panel ${
        padded ? 'p-3.5 sm:p-5' : ''
      } ${className}`}
      {...props}
    >
      {accent !== 'none' && (
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-[1px] rounded-t-xl ${
            accent === 'green'
              ? 'bg-gradient-to-r from-transparent via-[#2FB463]/80 to-transparent'
              : 'bg-gradient-to-r from-transparent via-[#E0181B]/80 to-transparent'
          }`}
        />
      )}
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h3 className="font-display font-semibold text-[15px] text-[#F2F4F6] tracking-[-0.01em]">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-[#86909C] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
