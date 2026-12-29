import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  delta?: string;
  deltaPositive?: boolean;
  sublabel?: string;
  tone?: 'default' | 'green' | 'red';
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  icon,
  delta,
  deltaPositive = true,
  sublabel,
  tone = 'default',
  onClick,
}: StatCardProps) {
  const iconBox =
    tone === 'green'
      ? 'bg-[#2FB463]/14 text-[#2FB463] border-[#2FB463]/30'
      : tone === 'red'
        ? 'bg-[#E0181B]/14 text-[#FF4D50] border-[#E0181B]/35'
        : 'bg-[#1D2024] text-[#C0C7D0] border-[#2E343C]';

  const topLine =
    tone === 'green'
      ? 'from-[#2FB463]/0 via-[#2FB463]/80 to-[#2FB463]/0'
      : tone === 'red'
        ? 'from-[#E0181B]/0 via-[#E0181B]/85 to-[#E0181B]/0'
        : 'from-white/0 via-white/10 to-white/0';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`group relative rounded-xl bg-[#17191B] border border-[#272C32] p-5 transition-all duration-200 ${
        onClick
          ? 'cursor-pointer hover:border-[#3A424C] hover:bg-[#1B1E21]'
          : 'hover:border-[#31373F]'
      } shadow-panel overflow-hidden`}
    >
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r ${topLine}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#86909C] truncate">
            {label}
          </p>
          <p className="font-display text-[28px] leading-tight font-bold text-[#F2F4F6] mt-2 tabular-nums tracking-[-0.02em]">
            {value}
          </p>
        </div>
        <div className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${iconBox}`}>
          {icon}
        </div>
      </div>

      {(delta || sublabel) && (
        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[#23272D]">
          {delta ? (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${
                deltaPositive ? 'text-[#2FB463]' : 'text-[#FF4D50]'
              }`}
            >
              {deltaPositive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {delta}
            </span>
          ) : (
            <span />
          )}
          {sublabel && <span className="text-[11px] text-[#86909C] truncate">{sublabel}</span>}
        </div>
      )}
    </div>
  );
}
