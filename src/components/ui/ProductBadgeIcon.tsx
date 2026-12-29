import { ProductType } from '../../types/erp';

/**
 * 7 custom tactile product emblems representing A-SHOP INDIA's exact garment accessories:
 * PU Labels, Woven Labels, Tags, Buttons, Metal ID, Threads & Zippers.
 */
export function ProductBadgeIcon({
  product,
  size = 'md',
}: {
  product: ProductType | string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';

  const renderSvg = () => {
    switch (product) {
      case 'PU Labels':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-pu)" />
            <rect x="7" y="12" width="26" height="16" rx="3.5" fill="#F1D6B6" fillOpacity="0.22" stroke="#F8E2C6" strokeWidth="1.4" strokeDasharray="3 2" />
            <path d="M20 15.5L24.5 24H21.7L20 20.6L18.3 24H15.5L20 15.5Z" fill="#FFF2E0" />
            <circle cx="10.5" cy="15.5" r="1" fill="#F8E2C6" />
            <circle cx="29.5" cy="24.5" r="1" fill="#F8E2C6" />
            <defs>
              <linearGradient id="p-pu" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#A96E3D" />
                <stop offset="1" stopColor="#6B3F1D" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Woven Labels':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-wv)" />
            <rect x="6" y="13" width="28" height="14" rx="2.5" fill="#FFFFFF" />
            <line x1="9.5" y1="14.5" x2="9.5" y2="25.5" stroke="#2FB463" strokeWidth="1.2" strokeDasharray="2 1.8" />
            <line x1="30.5" y1="14.5" x2="30.5" y2="25.5" stroke="#2FB463" strokeWidth="1.2" strokeDasharray="2 1.8" />
            <rect x="13" y="17.5" width="14" height="2.4" rx="1" fill="#174D2C" />
            <rect x="15.5" y="21.5" width="9" height="1.8" rx="0.9" fill="#2FB463" />
            <defs>
              <linearGradient id="p-wv" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2FB463" />
                <stop offset="1" stopColor="#19753E" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Tags':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-tg)" />
            <path d="M23.5 9.5C25.5 7 29.5 7.5 30 11" stroke="#FFF4DC" strokeWidth="1.6" strokeLinecap="round" />
            <g transform="rotate(-12 20 21)">
              <path d="M14 10H26L29 14V30H11V14Z" fill="#FFF9EE" />
              <circle cx="20" cy="14.5" r="2.2" fill="#C97E18" />
              <rect x="14.5" y="20" width="11" height="2" rx="1" fill="#2A2012" />
              <rect x="14.5" y="24" width="7.5" height="1.6" rx="0.8" fill="#E59D2C" />
            </g>
            <defs>
              <linearGradient id="p-tg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#E8A22E" />
                <stop offset="1" stopColor="#B56E0C" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Buttons':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-bt)" />
            <circle cx="20" cy="20" r="11.5" fill="#F2D08A" />
            <circle cx="20" cy="20" r="8.6" fill="#C49035" stroke="#FFF0C8" strokeWidth="1" />
            <circle cx="17.2" cy="17.2" r="1.4" fill="#3B2708" />
            <circle cx="22.8" cy="17.2" r="1.4" fill="#3B2708" />
            <circle cx="17.2" cy="22.8" r="1.4" fill="#3B2708" />
            <circle cx="22.8" cy="22.8" r="1.4" fill="#3B2708" />
            <defs>
              <linearGradient id="p-bt" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#C9963A" />
                <stop offset="1" stopColor="#7C5515" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Metal ID':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-mt)" />
            <rect x="6" y="14" width="28" height="12" rx="6" fill="url(#p-mt-plate)" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="0.9" />
            <circle cx="10.5" cy="20" r="1.6" fill="#1F2937" />
            <circle cx="29.5" cy="20" r="1.6" fill="#1F2937" />
            <rect x="14.5" y="18.2" width="11" height="2" rx="1" fill="#1E293B" />
            <rect x="16.5" y="21.4" width="7" height="1.2" rx="0.6" fill="#2FB463" />
            <defs>
              <linearGradient id="p-mt" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#4B5563" />
                <stop offset="1" stopColor="#1F2937" />
              </linearGradient>
              <linearGradient id="p-mt-plate" x1="6" y1="14" x2="34" y2="26" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F3F4F6" />
                <stop offset="1" stopColor="#9CA3AF" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Threads':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-th)" />
            {/* Thread spool / cone */}
            <path d="M14.5 11H25.5L28 29H12L14.5 11Z" fill="#CCFBF1" />
            <line x1="13.5" y1="15" x2="26.5" y2="15" stroke="#0D9488" strokeWidth="1.2" />
            <line x1="13" y1="19" x2="27" y2="19" stroke="#0D9488" strokeWidth="1.2" />
            <line x1="12.6" y1="23" x2="27.4" y2="23" stroke="#0D9488" strokeWidth="1.2" />
            <ellipse cx="20" cy="11" rx="5.5" ry="2" fill="#FFFFFF" />
            <ellipse cx="20" cy="11" rx="2.3" ry="0.9" fill="#0F766E" />
            <rect x="11" y="28.5" width="18" height="2.8" rx="1.4" fill="#134E4A" />
            <defs>
              <linearGradient id="p-th" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#14B8A6" />
                <stop offset="1" stopColor="#0F6B66" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'Zippers':
      default:
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" fill="none" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="url(#p-zp)" />
            {/* Zipper teeth track */}
            {[9, 13, 17, 21, 25, 29].map((y) => (
              <g key={y}>
                <rect x="16" y={y} width="3.5" height="2" rx="0.6" fill="#E9D5FF" />
                <rect x="20.5" y={y + 1.8} width="3.5" height="2" rx="0.6" fill="#C4B5FD" />
              </g>
            ))}
            {/* Zipper slider & puller */}
            <rect x="15.5" y="13.5" width="9" height="7" rx="2" fill="#FDE68A" />
            <rect x="17.5" y="18.5" width="5" height="11" rx="1.6" fill="#FBBF24" />
            <rect x="19" y="22.5" width="2" height="4.5" rx="0.8" fill="#4C1D95" />
            <defs>
              <linearGradient id="p-zp" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#7C3AED" />
                <stop offset="1" stopColor="#4338CA" />
              </linearGradient>
            </defs>
          </svg>
        );
    }
  };

  return (
    <span
      className={`${dims} rounded-xl inline-flex items-center justify-center shrink-0 shadow-[0_6px_14px_-6px_rgba(0,0,0,0.35)] ring-1 ring-black/10 dark:ring-white/10 transition-transform duration-200 group-hover:scale-105 overflow-hidden`}
    >
      {renderSvg()}
    </span>
  );
}
