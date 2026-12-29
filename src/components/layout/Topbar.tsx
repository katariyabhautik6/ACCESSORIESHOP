import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Search,
  X,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ROLE_DEFINITIONS, ROLE_ORDER } from '../../types/erp';
import { NAV_MAP } from './navigation';
import { formatINR } from '../../utils/format';
import { ThemeToggle } from '../ui';

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const {
    user,
    activeSection,
    setActiveSection,
    globalSearch,
    setGlobalSearch,
    switchRole,
    logout,
    lowStockItems,
    delayedOrders,
    overdueInvoices,
    criticalAlertCount,
  } = useERP();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const alertsRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  if (!user) return null;
  const navMeta = NAV_MAP[activeSection];
  const roleDef = ROLE_DEFINITIONS[user.role];

  return (
    <header className="sticky top-0 z-30 bg-[#121314]/94 backdrop-blur-md border-b border-[#22262C]">
      <div className="h-16 sm:h-[72px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: mobile menu + Title + Welcome back */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="lg:hidden h-9 w-9 rounded-lg bg-[#17191B] border border-[#272C32] flex items-center justify-center text-[#C0C7D0] hover:text-white shrink-0"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-[15px] sm:text-[21px] text-[#F2F4F6] tracking-[-0.02em] leading-tight truncate">
              {activeSection === 'dashboard' ? 'Dashboard Overview' : navMeta.label}
            </h1>
            <p className="hidden min-[400px]:block text-[10px] sm:text-xs text-[#86909C] truncate mt-0.5">
              {activeSection === 'dashboard' ? (
                <>
                  Welcome back,{' '}
                  <span className="text-[#2FB463] font-medium">{user.name}</span>
                </>
              ) : (
                navMeta.description
              )}
            </p>
          </div>
        </div>

        {/* Right controls — mobile-tight yet desktop-identical */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Current Role Selector Box */}
          <div className="relative" ref={roleRef}>
            <button
              onClick={() => {
                setRoleMenuOpen((prev) => !prev);
                setAlertsOpen(false);
              }}
              aria-label="Switch role"
              className="h-9 sm:h-11 px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-[#17191B] border border-[#2B3139] hover:border-[#2FB463]/60 flex items-center gap-1.5 sm:gap-4 transition-colors text-left"
            >
              <div className="leading-tight">
                <p className="hidden sm:block text-[9px] text-[#86909C] font-medium">Current Role</p>
                <p className="text-[11px] sm:text-xs font-semibold text-[#F2F4F6] whitespace-nowrap sm:mt-0.5">
                  <span className="sm:hidden">{roleDef.shortLabel}</span>
                  <span className="hidden sm:inline">{roleDef.label}</span>
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#86909C] shrink-0" />
            </button>

            {roleMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-24px)] rounded-xl bg-[#17191B] border border-[#2F353D] shadow-2xl overflow-hidden animate-fade-up z-50">
              <div className="px-3.5 py-2.5 border-b border-[#262B31]">
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C]">
                  Switch Active Role
                </p>
              </div>
              <div className="p-1.5 space-y-0.5">
                {ROLE_ORDER.map((rKey) => {
                  const def = ROLE_DEFINITIONS[rKey];
                  const active = user.role === rKey;
                  return (
                    <button
                      key={rKey}
                      onClick={() => {
                        switchRole(rKey);
                        setRoleMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-[#2FB463]/16 text-[#43D67B]'
                          : 'text-[#C0C7D0] hover:bg-[#21252B] hover:text-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">{def.label}</p>
                        <p className="text-[10px] text-[#86909C] truncate">{def.department}</p>
                      </div>
                      {active && <span className="h-2 w-2 rounded-full bg-[#2FB463] shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <div className="p-1.5 border-t border-[#262B31]">
                <button
                  onClick={logout}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-[#FF6467] hover:bg-[#E0181B]/12 flex items-center gap-2 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out to Login
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Expandable Search (Desktop inline, Mobile drawer bar) */}
        {searchOpen ? (
          <div className="hidden md:flex items-center relative w-52">
            <Search className="h-3.5 w-3.5 text-[#6E7781] absolute left-3 pointer-events-none" />
            <input
              autoFocus
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders, WO..."
              className="w-full h-9 pl-8 pr-7 rounded-lg bg-[#17191B] border border-[#2FB463] text-xs text-[#F2F4F6] placeholder-[#6E7781] focus:outline-none"
            />
            <button
              onClick={() => {
                setGlobalSearch('');
                setSearchOpen(false);
              }}
              aria-label="Close search"
              className="absolute right-2 text-[#6E7781] hover:text-[#F2F4F6]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
            className="flex h-9 w-9 rounded-lg bg-[#17191B] border border-[#272C32] hover:border-[#39414B] items-center justify-center text-[#C0C7D0] hover:text-white transition-colors"
          >
            <Search className="h-4 w-4" />
          </button>
        )}

        {/* Fullscreen toggle */}
        <button
          onClick={toggleFullscreen}
          aria-label="Toggle fullscreen"
          title="Toggle fullscreen"
          className="hidden sm:flex h-9 w-9 rounded-lg bg-[#17191B] border border-[#272C32] hover:border-[#39414B] items-center justify-center text-[#C0C7D0] hover:text-white transition-colors"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        {/* Light / Dark Toggle */}
        <ThemeToggle />

        {/* Notification Bell with Red Alert Badge */}
        <div className="relative" ref={alertsRef}>
          <button
            onClick={() => {
              setAlertsOpen((prev) => !prev);
              setRoleMenuOpen(false);
            }}
            aria-label="Open alerts"
            className="relative h-9 w-9 rounded-lg bg-[#17191B] border border-[#272C32] hover:border-[#39414B] flex items-center justify-center text-[#C0C7D0] hover:text-white transition-colors"
          >
            <Bell className="h-4 w-4" />
            {criticalAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#E0181B] text-[9px] font-mono font-bold text-white flex items-center justify-center ring-2 ring-[#121314]">
                {criticalAlertCount}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-auto sm:mt-2 w-[calc(100vw-24px)] sm:w-80 max-w-sm rounded-xl bg-[#17191B] border border-[#2F353D] shadow-2xl overflow-hidden animate-fade-up z-50">
              <div className="px-4 py-3 border-b border-[#262B31] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#E0181B]" />
                  <span className="text-xs font-semibold text-[#F2F4F6]">Active Plant Alerts</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#E0181B]/18 text-[#FF6467] border border-[#E0181B]/35">
                  {criticalAlertCount} OPEN
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#23272D]">
                {criticalAlertCount === 0 && (
                  <p className="p-4 text-xs text-[#86909C] text-center">
                    All lines, stock levels, and invoices are healthy.
                  </p>
                )}
                {delayedOrders.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => {
                      setActiveSection('sales_orders');
                      setAlertsOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#1D2024] transition-colors"
                  >
                    <p className="text-[11px] font-mono text-[#FF5A5D]">DELAYED ORDER · {o.orderNumber}</p>
                    <p className="text-xs text-[#E3E7EC] mt-0.5 truncate">{o.productName}</p>
                    <p className="text-[11px] text-[#86909C] mt-0.5">{o.customerName}</p>
                  </button>
                ))}
                {lowStockItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveSection('inventory');
                      setAlertsOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#1D2024] transition-colors"
                  >
                    <p className="text-[11px] font-mono text-[#E59D2C]">LOW STOCK · {item.sku}</p>
                    <p className="text-xs text-[#E3E7EC] mt-0.5 truncate">{item.name}</p>
                    <p className="text-[11px] text-[#86909C] mt-0.5">
                      {item.currentStock} {item.unit} left (min {item.minThreshold})
                    </p>
                  </button>
                ))}
                {overdueInvoices.map((inv) => (
                  <button
                    key={inv.id}
                    onClick={() => {
                      setActiveSection('billing');
                      setAlertsOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#1D2024] transition-colors"
                  >
                    <p className="text-[11px] font-mono text-[#FF5A5D]">
                      OVERDUE INVOICE · {inv.invoiceNumber}
                    </p>
                    <p className="text-xs text-[#E3E7EC] mt-0.5 truncate">{inv.customerName}</p>
                    <p className="text-[11px] text-[#86909C] mt-0.5">{formatINR(inv.totalAmount)}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Mobile Expandable Search Strip */}
      {searchOpen && (
        <div className="md:hidden px-3 pb-3 animate-fade-up">
          <div className="relative flex items-center">
            <Search className="h-3.5 w-3.5 text-[#2FB463] absolute left-3 pointer-events-none" />
            <input
              autoFocus
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders, customers, WO..."
              className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#17191B] border border-[#2FB463] text-xs text-[#F2F4F6] placeholder-[#6E7781] focus:outline-none"
            />
            <button
              onClick={() => {
                setGlobalSearch('');
                setSearchOpen(false);
              }}
              aria-label="Close mobile search"
              className="absolute right-2.5 text-[#6E7781] hover:text-[#F2F4F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
