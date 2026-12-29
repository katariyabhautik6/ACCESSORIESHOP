import React from 'react';

export type BackdropKind =
  | 'orders'
  | 'quantity'
  | 'production'
  | 'pending'
  | 'completed'
  | 'rejection'
  | 'wastage'
  | 'inventory'
  | 'quality'
  | 'billing'
  | 'planning'
  | 'calendar';

const BACKDROP_IMAGES: Record<BackdropKind, string> = {
  orders: '/images/kpi-orders.jpg',
  quantity: '/images/kpi-quantity.jpg',
  production: '/images/kpi-production.jpg',
  pending: '/images/kpi-pending.jpg',
  completed: '/images/kpi-completed.jpg',
  rejection: '/images/kpi-rejection.jpg',
  wastage: '/images/kpi-wastage.jpg',
  inventory: '/images/kpi-inventory.jpg',
  quality: '/images/kpi-quantity.jpg',
  billing: '/images/kpi-billing.jpg',
  planning: '/images/kpi-orders.jpg',
  calendar: '/images/kpi-billing.jpg',
};

export function CardBackdrop({
  kind,
  tone = 'green',
  className = '',
}: {
  kind: BackdropKind;
  tone?: 'green' | 'red' | 'amber' | 'neutral';
  className?: string;
}) {
  const imageSrc = BACKDROP_IMAGES[kind];
  const accentEdge =
    tone === 'red'
      ? 'bg-[#E0181B]'
      : tone === 'amber'
        ? 'bg-[#E59D2C]'
        : tone === 'neutral'
          ? 'bg-[#64748B]'
          : 'bg-[#2FB463]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
    >
      {/* Clean, sharp full-box background photo (zero blur!) */}
      <img
        src={imageSrc}
        alt=""
        loading="lazy"
        className="w-full h-full object-cover object-center opacity-100 scale-[1.01] group-hover:scale-[1.05] transition-transform duration-500 ease-out"
      />

      {/* Clean translucent tint behind text (valid bracket opacity so Dark Mode is always crisp!) */}
      <div className="absolute inset-0 bg-[#17191B]/[0.78] card-backdrop-scrim" />

      {/* Subtle crisp top hairline accent */}
      <div className={`absolute top-0 left-0 h-[2px] w-16 opacity-80 ${accentEdge}`} />
    </div>
  );
}

/**
 * Reusable KPI / summary stat box with crystal-clear right-side photo & dark high-contrast text.
 */
export function MetricTile({
  label,
  value,
  sublabel,
  backdrop,
  tone = 'green',
  valueClassName = '',
  className = '',
}: {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  backdrop: BackdropKind;
  tone?: 'green' | 'red' | 'amber' | 'neutral';
  valueClassName?: string;
  className?: string;
}) {
  const hoverBorder =
    tone === 'red'
      ? 'hover:border-[#E0181B]/60'
      : tone === 'amber'
        ? 'hover:border-[#E59D2C]/60'
        : 'hover:border-[#2FB463]/60';

  return (
    <div
      className={`group relative overflow-hidden rounded-xl bg-[#17191B] border border-[#272C32] p-3.5 sm:p-4 shadow-panel transition-all duration-200 hover:-translate-y-[2px] ${hoverBorder} ${className}`}
    >
      <CardBackdrop kind={backdrop} tone={tone} />
      <div className="relative z-10 w-full kpi-text-strong min-w-0">
        <p className="text-[10px] font-mono uppercase tracking-[0.1em] sm:tracking-[0.12em] font-bold text-[#9AA4B0] truncate">
          {label}
        </p>
        <p
          className={`font-display text-xl sm:text-2xl font-extrabold mt-1 tabular-nums text-[#F2F4F6] break-words ${valueClassName}`}
        >
          {value}
        </p>
        {sublabel && (
          <p className="text-[11px] font-semibold text-[#86909C] mt-0.5 truncate">{sublabel}</p>
        )}
      </div>
    </div>
  );
}
