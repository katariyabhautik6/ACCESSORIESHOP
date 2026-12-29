import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="h-12 w-12 rounded-xl bg-[#1D2024] border border-[#2C3239] flex items-center justify-center text-[#86909C] mb-3">
        {icon}
      </div>
      <h4 className="font-display font-semibold text-sm text-[#F2F4F6]">{title}</h4>
      <p className="text-xs text-[#86909C] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
