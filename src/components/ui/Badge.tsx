import React from 'react';

export type BadgeTone = 'green' | 'red' | 'amber' | 'neutral' | 'steel' | 'outline';

const toneStyles: Record<BadgeTone, string> = {
  green: 'bg-[#2FB463]/14 text-[#43D67B] border-[#2FB463]/35',
  red: 'bg-[#E0181B]/14 text-[#FF6467] border-[#E0181B]/40',
  amber: 'bg-[#E59D2C]/14 text-[#F3BA59] border-[#E59D2C]/35',
  steel: 'bg-[#5B728A]/18 text-[#9EC0DF] border-[#5B728A]/40',
  neutral: 'bg-[#24282E] text-[#C0C7D0] border-[#343A42]',
  outline: 'bg-transparent text-[#86909C] border-[#2F353D]',
};

const dotStyles: Record<BadgeTone, string> = {
  green: 'bg-[#2FB463]',
  red: 'bg-[#E0181B]',
  amber: 'bg-[#E59D2C]',
  steel: 'bg-[#7EAAD4]',
  neutral: 'bg-[#86909C]',
  outline: 'bg-[#5B646F]',
};

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', dot = false, children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap tracking-[0.01em] ${toneStyles[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotStyles[tone]}`} />}
      {children}
    </span>
  );
}
