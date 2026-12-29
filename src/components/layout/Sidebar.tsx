import { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { NavSection, ROLE_DEFINITIONS } from '../../types/erp';
import { BrandLogo } from '../ui';
import { NAV_ITEMS } from './navigation';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_BADGE_COLORS: Record<NavSection, string> = {
  dashboard: 'bg-[#2FB463]/16 text-[#2FB463] border-[#2FB463]/35',
  sales_orders: 'bg-[#3B82F6]/16 text-[#2563EB] dark:text-[#60A5FA] border-[#3B82F6]/35',
  production_planning: 'bg-[#E59D2C]/16 text-[#B4690E] dark:text-[#F3BA59] border-[#E59D2C]/35',
  production: 'bg-[#10B981]/16 text-[#047857] dark:text-[#34D399] border-[#10B981]/35',
  quality_control: 'bg-[#E0181B]/14 text-[#C91417] dark:text-[#FF6467] border-[#E0181B]/35',
  final_production: 'bg-[#14B8A6]/16 text-[#0F766E] dark:text-[#2DD4BF] border-[#14B8A6]/35',
  inventory: 'bg-[#0EA5A4]/16 text-[#0F766E] dark:text-[#2DD4BF] border-[#0EA5A4]/35',
  tally_integration: 'bg-[#2FB463]/16 text-[#197A40] dark:text-[#43D67B] border-[#2FB463]/35',
  billing: 'bg-[#C89D46]/18 text-[#8E6514] dark:text-[#E2B862] border-[#C89D46]/35',
  reports: 'bg-[#06B6D4]/16 text-[#0E7490] dark:text-[#22D3EE] border-[#06B6D4]/35',
  activity_log: 'bg-[#8B5CF6]/16 text-[#6D28D9] dark:text-[#A78BFA] border-[#8B5CF6]/35',
  settings: 'bg-[#64748B]/16 text-[#334155] dark:text-[#94A3B8] border-[#64748B]/35',
};

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {
    user,
    activeSection,
    setActiveSection,
    lowStockItems,
    delayedOrders,
    overdueInvoices,
    db,
  } = useERP();

  // Lock background scroll while mobile sidebar drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  if (!user) return null;
  const roleDef = ROLE_DEFINITIONS[user.role];
  const visibleItems = NAV_ITEMS.filter((item) => roleDef.allowedSections.includes(item.id));

  const getBadgeCount = (id: NavSection): number => {
    if (id === 'sales_orders') return delayedOrders.length;
    if (id === 'inventory') return lowStockItems.length;
    if (id === 'billing') return overdueInvoices.length;
    if (id === 'quality_control') {
      return db.inspections.filter((q) => q.status === 'pending' || q.status === 'rework').length;
    }
    return 0;
  };

  const renderContent = (isMobile: boolean) => {
    const isNarrow = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-[#121314] border-r border-[#22262C]">
        {/* Brand header */}
        <div
          className={`h-[72px] flex items-center ${
            isNarrow ? 'justify-center px-2' : 'justify-between gap-2 px-4'
          } shrink-0 border-b border-[#1E2228]/80`}
        >
          <BrandLogo compact={isNarrow} size="sm" />
          {isMobile && (
            <button
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#86909C] hover:text-[#F2F4F6] hover:bg-[#1D2024] shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation links — Solid #2FB463 Active Pill + Unique Module Badges */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {visibleItems.map((item) => {
            const isActive = activeSection === item.id;
            const alertCount = getBadgeCount(item.id);
            const badgeStyle = NAV_BADGE_COLORS[item.id];
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveSection(item.id);
                  if (isMobile) onCloseMobile();
                }}
                title={isNarrow ? item.label : undefined}
                className={`group relative w-full flex items-center ${
                  isNarrow ? 'justify-center px-1.5' : 'justify-between px-2.5'
                } h-11 rounded-xl text-[13px] transition-all duration-150 ${
                  isActive
                    ? 'bg-[#2FB463] text-white font-semibold shadow-[0_8px_20px_-8px_rgba(47,180,99,0.8)]'
                    : 'sidebar-nav-inactive font-medium hover:bg-[#191C20] hover:translate-x-[2px]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive
                        ? 'bg-white/22 border-white/30 text-white'
                        : badgeStyle
                    }`}
                  >
                    {item.icon}
                  </span>
                  {!isNarrow && <span className="truncate">{item.label}</span>}
                </span>

                {!isNarrow && alertCount > 0 && (
                  <span
                    className={`h-5 min-w-[20px] px-1.5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center transition-transform group-hover:scale-110 ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-[#E0181B]/18 text-[#C91417] dark:text-[#FF6467] border border-[#E0181B]/45'
                    }`}
                  >
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ease-out z-[35] ${
          collapsed ? 'w-[74px]' : 'w-[244px]'
        }`}
      >
        {renderContent(false)}

        {/* Single sidebar collapse/expand toggle on the sidebar border seam */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex items-center justify-center absolute top-[36px] -translate-y-1/2 -right-3 z-40 h-6 w-6 rounded-full bg-[#17191B] border border-[#2C3239] text-[#86909C] hover:text-[#2FB463] hover:border-[#2FB463] shadow-[0_2px_8px_rgba(0,0,0,0.28)] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2FB463]"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/85 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[86vw] max-w-[310px] h-[100dvh] shadow-2xl overflow-hidden">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
