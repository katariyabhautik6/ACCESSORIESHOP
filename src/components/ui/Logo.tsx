export interface BrandMarkProps {
  className?: string;
}

/**
 * Vector emblem of the ACCESSORIES SHOP 3-swoosh triangular mark:
 * Charcoal fin (#1F1A17), Gold fin (#CDA800), and Teal arch (#3C746B).
 */
export function BrandMark({ className = 'w-full h-full' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      role="img"
      aria-label="ACCESSORIES SHOP mark"
    >
      <path
        d="M 45.93 12.68 C 46.17 29.55, 46.67 46.01, 46.42 57.94 C 46.09 66.42, 38.27 70.53, 16.88 73.33 C 33.09 67.57, 43.21 46.01, 45.93 12.68 Z"
        fill="#1F1A17"
      />
      <path
        d="M 52.76 30.37 C 49.55 41.07, 47.65 49.71, 47.98 56.71 C 48.56 62.96, 59.26 67.24, 93.00 84.85 C 69.55 69.46, 56.79 52.59, 52.76 30.37 Z"
        fill="#CDA800"
      />
      <path
        d="M 7.00 87.32 C 27.99 76.87, 39.51 64.11, 49.63 64.11 C 58.93 64.11, 67.08 74.40, 72.84 82.05 C 58.85 73.33, 34.16 75.80, 7.00 87.32 Z"
        fill="#3C746B"
      />
    </svg>
  );
}

export interface LogoProps {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'stacked';
  className?: string;
}

const SHOP_LETTERS = ['S', 'H', 'O', 'P'] as const;

export function BrandLogo({
  compact = false,
  size = 'md',
  layout = 'horizontal',
  className = '',
}: LogoProps) {
  const isStacked = layout === 'stacked';

  const badgeSize = isStacked
    ? size === 'sm'
      ? 'h-12 w-12 rounded-xl p-1.5'
      : size === 'lg'
        ? 'h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] rounded-2xl p-2'
        : 'h-16 w-16 rounded-2xl p-1.5'
    : size === 'sm'
      ? 'h-9 w-9 rounded-lg p-[3px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl p-1'
        : 'h-10 w-10 rounded-xl p-1';

  const titleClass = isStacked
    ? size === 'sm'
      ? 'text-[17px] tracking-[0.12em]'
      : size === 'lg'
        ? 'text-[24px] sm:text-[28px] lg:text-[30px] tracking-[0.1em]'
        : 'text-[22px] tracking-[0.1em]'
    : size === 'sm'
      ? 'text-[13.5px] tracking-[0.06em]'
      : size === 'lg'
        ? 'text-[20px] tracking-[0.08em]'
        : 'text-[16px] tracking-[0.07em]';

  const subClass = isStacked
    ? size === 'sm'
      ? 'text-[9.5px] w-[56%] mt-1'
      : size === 'lg'
        ? 'text-[10.5px] sm:text-[12px] w-[56%] mt-1.5'
        : 'text-[10.5px] w-[56%] mt-1'
    : size === 'sm'
      ? 'text-[8.5px] w-[60%] mt-[3px]'
      : size === 'lg'
        ? 'text-[10.5px] w-[58%] mt-1'
        : 'text-[9.5px] w-[58%] mt-[3px]';

  return (
    <div
      className={`select-none ${
        isStacked
          ? 'inline-flex flex-col items-center gap-3 sm:gap-3.5'
          : 'inline-flex items-center gap-2.5 min-w-0'
      } ${className}`}
    >
      <div
        className={`${badgeSize} brand-mark-badge relative flex items-center justify-center shrink-0`}
      >
        <BrandMark />
      </div>

      {!compact && (
        <div className="leading-none min-w-0 inline-flex flex-col items-center">
          <span
            className={`brand-wordmark font-brand font-semibold uppercase whitespace-nowrap leading-none ${titleClass}`}
          >
            ACCESSORIES
          </span>
          <span
            aria-label="SHOP"
            className={`brand-subword font-brand font-medium uppercase flex items-center justify-between leading-none mx-auto ${subClass}`}
          >
            {SHOP_LETTERS.map((ch) => (
              <span key={ch} aria-hidden="true">
                {ch}
              </span>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}
