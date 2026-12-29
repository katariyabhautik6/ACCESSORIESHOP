export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: 'green' | 'red' | 'amber' | 'steel';
  height?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

const barColors = {
  green: 'bg-[#2FB463]',
  red: 'bg-[#E0181B]',
  amber: 'bg-[#E59D2C]',
  steel: 'bg-[#6F8EA9]',
};

const heightClasses = {
  xs: 'h-1',
  sm: 'h-1.5',
  md: 'h-2.5',
};

export function ProgressBar({
  value,
  max = 100,
  tone = 'green',
  height = 'sm',
  showLabel = false,
}: ProgressBarProps) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2.5 w-full">
      <div className={`flex-1 bg-[#24282E] rounded-full overflow-hidden ${heightClasses[height]}`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${barColors[tone]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-[11px] font-mono text-[#C0C7D0] tabular-nums w-9 text-right shrink-0">
          {pct}%
        </span>
      )}
    </div>
  );
}
