import { UserRole } from '../../types/erp';

/**
 * Editorial flat-lay artwork showcasing ACCESSORIES SHOP's 7 garment accessories:
 * PU Labels, Woven Labels, Hang Tags, Buttons, Metal ID, Threads & Zippers.
 */
export function BrandHeroArtwork({ isLight }: { isLight: boolean }) {
  const cardStroke = isLight ? 'rgba(18,19,20,0.12)' : 'rgba(255,255,255,0.08)';
  const baseFill = isLight ? '#E7ECEF' : '#151719';
  const surfaceFill = isLight ? '#FFFFFF' : '#1E2125';

  return (
    <svg
      viewBox="0 16 420 364"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      fill="none"
      aria-label="ACCESSORIES SHOP Garment Accessories Showcase"
    >
      <defs>
        <linearGradient id="leatherGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#B88354" />
          <stop offset="55%" stopColor="#8F5F38" />
          <stop offset="100%" stopColor="#5C3A21" />
        </linearGradient>
        <linearGradient id="metalGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E4E8EC" />
          <stop offset="45%" stopColor="#8C96A2" />
          <stop offset="100%" stopColor="#4B535D" />
        </linearGradient>
        <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2D08A" />
          <stop offset="50%" stopColor="#C19242" />
          <stop offset="100%" stopColor="#6E4E1B" />
        </linearGradient>
        <linearGradient id="tagGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#F4F1EA'} />
          <stop offset="100%" stopColor={isLight ? '#E6E1D6' : '#D5CFC3'} />
        </linearGradient>
        <linearGradient id="emeraldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#42D87C" />
          <stop offset="100%" stopColor="#1E8A49" />
        </linearGradient>
        <radialGradient id="glowSpot" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#2FB463" stopOpacity={isLight ? '0.16' : '0.22'} />
          <stop offset="100%" stopColor="#2FB463" stopOpacity="0" />
        </radialGradient>
        <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#000000" floodOpacity={isLight ? '0.16' : '0.5'} />
        </filter>
        <pattern id="weavePat" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3H6M3 0V6" stroke={isLight ? '#D4DBE2' : '#2E343C'} strokeWidth="0.7" />
        </pattern>
      </defs>

      {/* Studio backdrop */}
      <rect width="420" height="460" fill={baseFill} />
      <rect width="420" height="460" fill="url(#glowSpot)" />

      {/* Subtle fabric grid texture */}
      <g opacity="0.55">
        <path d="M0 90L420 0M0 190L420 90M0 300L420 200M0 410L420 310" stroke={cardStroke} strokeWidth="0.8" />
      </g>

      {/* 1. Thread Cone (top right) */}
      <g transform="translate(278, 34) rotate(12)" filter="url(#softShadow)">
        <path d="M18 16L62 16L74 114L6 114Z" fill="url(#emeraldGrad)" />
        {/* Wound thread horizontal sheen lines */}
        {[28, 38, 48, 58, 68, 78, 88, 98].map((y) => (
          <path key={y} d={`M${18 - (y - 16) * 0.11} ${y}H${62 + (y - 16) * 0.11}`} stroke="#166936" strokeWidth="1.2" opacity="0.55" />
        ))}
        <ellipse cx="40" cy="16" rx="22" ry="7" fill="#52E58C" />
        <ellipse cx="40" cy="16" rx="10" ry="3.2" fill="#17191B" />
        <ellipse cx="40" cy="114" rx="34" ry="9" fill="#1A753F" />
        <path d="M14 114L66 114L69 124H11Z" fill="#2A3038" />
      </g>

      {/* 2. Zipper Track + Puller (left vertical diagonal) */}
      <g transform="translate(46, 36) rotate(-18)" filter="url(#softShadow)">
        <rect x="0" y="0" width="46" height="248" rx="6" fill={isLight ? '#23282E' : '#0E1012'} stroke={cardStroke} />
        {/* Zipper teeth */}
        {Array.from({ length: 24 }).map((_, i) => (
          <g key={i}>
            <rect x="15" y={12 + i * 9.5} width="7" height="4.5" rx="1" fill="url(#brassGrad)" />
            <rect x="24" y={16.5 + i * 9.5} width="7" height="4.5" rx="1" fill="url(#brassGrad)" />
          </g>
        ))}
        {/* Slider body & pull tab */}
        <g transform="translate(10, 74)">
          <rect x="0" y="0" width="26" height="24" rx="5" fill="url(#brassGrad)" />
          <rect x="5" y="18" width="16" height="46" rx="4" fill="url(#brassGrad)" stroke="#5E4114" strokeWidth="0.8" />
          <rect x="9.5" y="34" width="7" height="22" rx="2.5" fill={isLight ? '#23282E' : '#121314'} />
        </g>
      </g>

      {/* 3. Woven Damask Label (center back) */}
      <g transform="translate(118, 66) rotate(-5)" filter="url(#softShadow)">
        <rect x="0" y="0" width="174" height="72" rx="6" fill={surfaceFill} stroke={cardStroke} strokeWidth="1.2" />
        <rect x="4" y="4" width="166" height="64" rx="4" fill="url(#weavePat)" opacity="0.7" />
        {/* End-fold stitch edges */}
        <line x1="16" y1="6" x2="16" y2="66" stroke="#2FB463" strokeDasharray="3 3" strokeWidth="1.2" />
        <line x1="158" y1="6" x2="158" y2="66" stroke="#2FB463" strokeDasharray="3 3" strokeWidth="1.2" />
        <rect x="34" y="21" width="106" height="10" rx="2" fill={isLight ? '#17191B' : '#F2F4F6'} />
        <rect x="52" y="39" width="70" height="5" rx="2" fill="#2FB463" />
        <rect x="66" y="49" width="42" height="3.5" rx="1.5" fill="#86909C" opacity="0.65" />
      </g>

      {/* 4. PU Leather Patch Label (hero focal point) */}
      <g transform="translate(94, 152) rotate(4)" filter="url(#softShadow)">
        <rect x="0" y="0" width="212" height="114" rx="14" fill="url(#leatherGrad)" />
        {/* Stitched border groove */}
        <rect
          x="10"
          y="10"
          width="192"
          height="94"
          rx="9"
          fill="none"
          stroke="#F0D8B8"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeDasharray="6 4"
        />
        {/* Subtle embossed brand emblem */}
        <circle cx="106" cy="57" r="28" fill="none" stroke="#3D2412" strokeOpacity="0.52" strokeWidth="1.8" />
        <g transform="translate(83, 34) scale(0.46)">
          <path d="M 45.93 12.68 C 46.17 29.55, 46.67 46.01, 46.42 57.94 C 46.09 66.42, 38.27 70.53, 16.88 73.33 C 33.09 67.57, 43.21 46.01, 45.93 12.68 Z" fill="#2A170B" fillOpacity="0.72" />
          <path d="M 52.76 30.37 C 49.55 41.07, 47.65 49.71, 47.98 56.71 C 48.56 62.96, 59.26 67.24, 93.00 84.85 C 69.55 69.46, 56.79 52.59, 52.76 30.37 Z" fill="#D4AF1E" fillOpacity="0.88" />
          <path d="M 7.00 87.32 C 27.99 76.87, 39.51 64.11, 49.63 64.11 C 58.93 64.11, 67.08 74.40, 72.84 82.05 C 58.85 73.33, 34.16 75.80, 7.00 87.32 Z" fill="#3C746B" fillOpacity="0.9" />
        </g>
        {/* 4 corner rivets */}
        <circle cx="22" cy="22" r="3" fill="#4E311B" />
        <circle cx="190" cy="22" r="3" fill="#4E311B" />
        <circle cx="22" cy="92" r="3" fill="#4E311B" />
        <circle cx="190" cy="92" r="3" fill="#4E311B" />
      </g>

      {/* 5. Ivory Cotton Hang Tag with Eyelet & Cord */}
      <g transform="translate(242, 198) rotate(14)" filter="url(#softShadow)">
        <path d="M48 -38 C48 -14, 62 -10, 56 12" stroke="#2FB463" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M18 0 H94 L112 24 V142 H0 V24 Z" fill="url(#tagGrad)" />
        {/* Brass eyelet */}
        <circle cx="56" cy="18" r="10" fill="url(#brassGrad)" />
        <circle cx="56" cy="18" r="5" fill={baseFill} />
        {/* Minimalist tag graphic */}
        <line x1="20" y1="54" x2="92" y2="54" stroke="#1E242B" strokeWidth="4" strokeLinecap="round" />
        <line x1="28" y1="68" x2="84" y2="68" stroke="#2FB463" strokeWidth="2.5" strokeLinecap="round" />
        {/* Barcode bars */}
        <g transform="translate(20, 96)" fill="#1E242B" opacity="0.82">
          {[0, 5, 9, 16, 20, 27, 31, 36, 44, 49, 53, 60, 66].map((x, i) => (
            <rect key={x} x={x} y="0" width={i % 3 === 0 ? 3 : 1.8} height="26" />
          ))}
        </g>
      </g>

      {/* 6. Metal ID Plate (bottom left) */}
      <g transform="translate(52, 286) rotate(-7)" filter="url(#softShadow)">
        <rect x="0" y="0" width="164" height="44" rx="22" fill="url(#metalGrad)" />
        <rect x="4" y="4" width="156" height="36" rx="18" fill="none" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="0.9" />
        <circle cx="20" cy="22" r="4.5" fill="#2A3038" />
        <circle cx="144" cy="22" r="4.5" fill="#2A3038" />
        <rect x="44" y="16" width="76" height="5" rx="2" fill="#1E2329" fillOpacity="0.72" />
        <rect x="58" y="25" width="48" height="3.5" rx="1.5" fill="#2FB463" />
      </g>

      {/* 7. Sculpted Antique Brass Buttons (bottom center-right) */}
      <g transform="translate(186, 292)" filter="url(#softShadow)">
        <circle cx="28" cy="28" r="26" fill="url(#brassGrad)" />
        <circle cx="28" cy="28" r="20" fill="none" stroke="#624414" strokeWidth="1.6" />
        <circle cx="22" cy="22" r="2.8" fill="#3D2A0C" />
        <circle cx="34" cy="22" r="2.8" fill="#3D2A0C" />
        <circle cx="22" cy="34" r="2.8" fill="#3D2A0C" />
        <circle cx="34" cy="34" r="2.8" fill="#3D2A0C" />
      </g>
      <g transform="translate(238, 326)" filter="url(#softShadow)">
        <circle cx="19" cy="19" r="18" fill="url(#metalGrad)" />
        <circle cx="19" cy="19" r="13.5" fill="none" stroke="#3F4751" strokeWidth="1.3" />
        <circle cx="15" cy="15" r="2" fill="#1F2429" />
        <circle cx="23" cy="15" r="2" fill="#1F2429" />
        <circle cx="15" cy="23" r="2" fill="#1F2429" />
        <circle cx="23" cy="23" r="2" fill="#1F2429" />
      </g>

      {/* Soft bottom vignette blending smoothly into the brand footer */}
      <defs>
        <linearGradient id="bottomScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#17191B'} stopOpacity="0" />
          <stop offset="100%" stopColor={isLight ? '#FFFFFF' : '#17191B'} stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <rect x="0" y="330" width="420" height="54" fill="url(#bottomScrim)" />
    </svg>
  );
}

/**
 * 5 unique tactile SVG illustrations rendered inside each Role Selection card.
 */
export function RoleIllustration({ role, selected }: { role: UserRole; selected: boolean }) {
  const bg = selected ? 'rgba(47,180,99,0.18)' : 'rgba(255,255,255,0.04)';
  const stroke = selected ? '#2FB463' : '#323942';

  switch (role) {
    case 'admin':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={stroke} strokeWidth="1.4" />
          {/* Command Shield */}
          <path d="M32 12L49 19V32C49 43 41.5 50 32 53C22.5 50 15 43 15 32V19L32 12Z" fill="#1D232A" stroke="#2FB463" strokeWidth="2" />
          <path d="M32 18L43 22.8V31.5C43 39.2 38 44.5 32 47V18Z" fill="#2FB463" fillOpacity="0.28" />
          {/* Crown / key core */}
          <path d="M24 35L26 26L32 30.5L38 26L40 35H24Z" fill="#F2F4F6" />
          <rect x="25" y="37" width="14" height="3.2" rx="1.6" fill="#2FB463" />
          <circle cx="46" cy="18" r="3.5" fill="#E0181B" />
        </svg>
      );

    case 'sales_executive':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={stroke} strokeWidth="1.4" />
          {/* Rising sales bars */}
          <rect x="13" y="37" width="7" height="14" rx="2" fill="#3D4652" />
          <rect x="23" y="30" width="7" height="21" rx="2" fill="#248F50" />
          <rect x="33" y="22" width="7" height="29" rx="2" fill="#2FB463" />
          {/* Hanging Tag Swatch */}
          <g transform="translate(36, 12) rotate(12)">
            <path d="M3 0H15L19 5V24H0V5Z" fill="#F2EFE8" stroke="#2A3038" strokeWidth="1" />
            <circle cx="9.5" cy="5.5" r="2.2" fill="#C19242" />
            <line x1="4" y1="13" x2="15" y2="13" stroke="#1E242B" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="4" y1="17.5" x2="12" y2="17.5" stroke="#2FB463" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          {/* Growth arrow */}
          <path d="M14 28L25 20L32 23L42 14" stroke="#42D87C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'production_manager':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={stroke} strokeWidth="1.4" />
          {/* Planning clipboard */}
          <rect x="14" y="15" width="28" height="36" rx="4" fill="#1D232A" stroke="#53606E" strokeWidth="1.6" />
          <rect x="22" y="11" width="12" height="6" rx="2" fill="#2FB463" />
          <rect x="19" y="23" width="18" height="3" rx="1.5" fill="#42D87C" />
          <rect x="19" y="30" width="14" height="3" rx="1.5" fill="#9AA4B0" />
          <rect x="19" y="37" width="11" height="3" rx="1.5" fill="#9AA4B0" />
          <rect x="19" y="44" width="16" height="3" rx="1.5" fill="#2FB463" fillOpacity="0.65" />
          {/* Interlocking precision gear */}
          <g transform="translate(43, 39)">
            <circle cx="0" cy="0" r="11" fill="#C19242" stroke="#121314" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="4.5" fill="#121314" />
            {[0, 45, 90, 135].map((ang) => (
              <rect key={ang} x="-2.5" y="-14" width="5" height="28" rx="1.5" fill="#C19242" transform={`rotate(${ang})`} />
            ))}
            <circle cx="0" cy="0" r="9" fill="#E3B96A" />
            <circle cx="0" cy="0" r="4.2" fill="#17191B" />
          </g>
        </svg>
      );

    case 'production_operator':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={stroke} strokeWidth="1.4" />
          {/* Hydraulic embossing press frame */}
          <rect x="12" y="44" width="40" height="8" rx="2.5" fill="#323942" />
          <rect x="16" y="13" width="6" height="32" rx="1.5" fill="#4B5561" />
          <rect x="42" y="13" width="6" height="32" rx="1.5" fill="#4B5561" />
          <rect x="14" y="11" width="36" height="7" rx="2" fill="#86909C" />
          {/* Piston & Press head */}
          <rect x="29" y="18" width="6" height="11" fill="#C5CDD6" />
          <rect x="22" y="27" width="20" height="9" rx="2" fill="#1F2429" stroke="#2FB463" strokeWidth="1.8" />
          {/* Fresh PU Label being stamped */}
          <rect x="22" y="39" width="20" height="5" rx="1.5" fill="#B88354" />
          {/* Status indicator LED */}
          <circle cx="32" cy="31.5" r="2.2" fill="#42D87C" />
        </svg>
      );

    case 'accountant':
      return (
        <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="14" fill={bg} stroke={stroke} strokeWidth="1.4" />
          {/* GST Invoice ledger sheet */}
          <rect x="12" y="11" width="28" height="38" rx="3.5" fill="#F2F4F6" />
          <rect x="16" y="17" width="14" height="3" rx="1.2" fill="#2FB463" />
          <rect x="16" y="24" width="20" height="2.2" rx="1" fill="#9AA4B0" />
          <rect x="16" y="29" width="16" height="2.2" rx="1" fill="#9AA4B0" />
          <rect x="16" y="34" width="18" height="2.2" rx="1" fill="#9AA4B0" />
          <rect x="16" y="40" width="12" height="3" rx="1" fill="#1E242B" />
          {/* Calculator tile */}
          <rect x="31" y="24" width="21" height="28" rx="4" fill="#1B2026" stroke="#2FB463" strokeWidth="1.8" />
          <rect x="34.5" y="28" width="14" height="6" rx="1.5" fill="#2FB463" fillOpacity="0.85" />
          {[35, 41, 47].map((cx) =>
            [38, 43, 48].map((cy) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.4" fill={cx === 47 && cy === 48 ? '#2FB463' : '#C0C7D0'} />
            ))
          )}
        </svg>
      );
  }
}
