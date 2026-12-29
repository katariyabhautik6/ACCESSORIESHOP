export interface LogoProps {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ compact = false, size = 'md' }: LogoProps) {
  const box = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`${box} relative flex items-center justify-center rounded-lg bg-[#17191B] border border-[#2FB463]/45 shadow-[0_0_20px_-6px_rgba(47,180,99,0.5)] shrink-0`}
      >
        <svg viewBox="0 0 32 32" className="w-[62%] h-[62%]" fill="none" aria-hidden="true">
          <path
            d="M16 4L27 26H21.8L16 14.1L10.2 26H5L16 4Z"
            fill="#F2F4F6"
          />
          <path
            d="M11.6 20.5H20.4L22 23.8H10L11.6 20.5Z"
            fill="#2FB463"
          />
          <circle cx="16" cy="9.5" r="1.6" fill="#2FB463" />
        </svg>
        <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#2FB463] ring-2 ring-[#121314]" />
      </div>
      {!compact && (
        <div className="leading-none min-w-0">
          <div className="font-display font-bold tracking-[0.06em] text-[#F2F4F6] text-[15px] flex items-center gap-1.5 whitespace-nowrap">
            <span>A-SHOP</span>
            <span className="text-[#2FB463]">INDIA</span>
          </div>
          <div className="text-[9px] font-mono uppercase tracking-[0.1em] text-[#86909C] mt-1 whitespace-nowrap">
            Production Management System
          </div>
        </div>
      )}
    </div>
  );
}
