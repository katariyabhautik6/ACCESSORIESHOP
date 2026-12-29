import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Factory,
  Hourglass,
  Layers,
  Package,
  ReceiptIndianRupee,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { PRODUCT_TYPES, ROLE_DEFINITIONS, SalesOrder } from '../../types/erp';
import { Badge, Card, CardBackdrop, CustomDropdown, ProductBadgeIcon } from '../ui';
import type { BackdropKind } from '../ui';
import { formatNumber, formatShortDate, getOrderStatusLabel } from '../../utils/format';
import { orderStatusTone } from '../../utils/badges';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function DashboardPage() {
  const { db, user, setActiveSection } = useERP();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [chartMode, setChartMode] = useState<'month' | 'shifts'>('month');
  const [calCursor, setCalCursor] = useState(() => {
    // Default to current month of seeded upcoming deliveries so highlights are immediately visible
    const dates = db.salesOrders.map((o) => new Date(o.dueDate)).filter((d) => !Number.isNaN(d.getTime()));
    const ref = dates.length > 0 ? new Date() : new Date();
    return { year: ref.getFullYear(), month: ref.getMonth() };
  });

  const roleDef = user ? ROLE_DEFINITIONS[user.role] : ROLE_DEFINITIONS.admin;

  const kpis = useMemo(() => {
    const totalOrders = db.salesOrders.length;
    const totalOrderQty = db.salesOrders.reduce((s, o) => s + o.quantity, 0);
    const producedQty = db.salesOrders.reduce((s, o) => s + o.producedQuantity, 0);
    const pendingQty = Math.max(0, totalOrderQty - producedQty);
    const completedOrders = db.salesOrders.filter((o) => o.status === 'completed').length;
    const producedPct = totalOrderQty > 0 ? ((producedQty / totalOrderQty) * 100).toFixed(2) : '0.00';
    const pendingPct = totalOrderQty > 0 ? ((pendingQty / totalOrderQty) * 100).toFixed(2) : '0.00';

    const todayProduction = db.productionTrend[db.productionTrend.length - 1]?.actual ?? 0;
    const todayRejection = db.workOrders.reduce(
      (sum, w) => sum + w.stages.reduce((ss, st) => ss + st.rejectedQty, 0),
      0
    );
    const todayWastage = db.workOrders.reduce(
      (sum, w) => sum + w.stages.reduce((ss, st) => ss + st.wastageQty, 0),
      0
    );
    const todayOrders = db.salesOrders.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'in_production'
    ).length;

    return {
      totalOrders,
      totalOrderQty,
      producedQty,
      pendingQty,
      completedOrders,
      producedPct,
      pendingPct,
      todayProduction,
      todayRejection,
      todayWastage,
      todayOrders,
    };
  }, [db.salesOrders, db.workOrders, db.productionTrend]);

  const statusBreakdown = useMemo(() => {
    const completed = db.salesOrders.filter((o) => o.status === 'completed').length;
    const inProd = db.salesOrders.filter(
      (o) => o.status === 'in_production' || o.status === 'quality_check' || o.status === 'confirmed'
    ).length;
    const pending = db.salesOrders.filter((o) => o.status === 'pending' || o.status === 'delayed').length;
    const onHold = db.salesOrders.filter((o) => o.status === 'cancelled').length;
    return [
      { name: 'Completed', value: completed, color: '#2FB463' },
      { name: 'In Production', value: inProd, color: '#E59D2C' },
      { name: 'Pending', value: pending, color: '#E0181B' },
      { name: 'On Hold', value: onHold, color: '#6E7781' },
    ];
  }, [db.salesOrders]);

  const topProducts = useMemo(() => {
    const totals = new Map<string, number>();
    PRODUCT_TYPES.forEach((p) => totals.set(p, 0));
    db.salesOrders.forEach((o) => {
      totals.set(o.productName, (totals.get(o.productName) ?? 0) + o.quantity);
    });
    const list = Array.from(totals.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty);
    const grand = list.reduce((s, x) => s + x.qty, 0) || 1;
    const maxQty = list[0]?.qty || 1;
    return list.slice(0, 6).map((item) => ({
      ...item,
      pct: ((item.qty / grand) * 100).toFixed(2),
      barPct: Math.round((item.qty / maxQty) * 100),
    }));
  }, [db.salesOrders]);

  const sparklineProd = useMemo(
    () => db.productionTrend.map((d) => ({ v: d.actual })),
    [db.productionTrend]
  );
  const sparklineRej = useMemo(
    () => db.productionTrend.map((d) => ({ v: d.defects })),
    [db.productionTrend]
  );
  const sparklineWaste = useMemo(
    () => db.productionTrend.map((d) => ({ v: Math.max(12, Math.round(d.defects * 0.65)) })),
    [db.productionTrend]
  );
  const sparklineOrders = useMemo(
    () => [3, 5, 4, 6, 8, 5, 7, kpis.todayOrders || 6].map((v) => ({ v })),
    [kpis.todayOrders]
  );

  // Build calendar cells for Upcoming Deliveries
  const calendarData = useMemo(() => {
    const { year, month } = calCursor;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const prevMonthDays = new Date(year, month, 0).getDate();

    const deliveryByDay = new Map<number, SalesOrder['priority']>();
    const rank: Record<SalesOrder['priority'], number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };
    db.salesOrders.forEach((so) => {
      const dt = new Date(so.dueDate);
      if (dt.getFullYear() === year && dt.getMonth() === month) {
        const d = dt.getDate();
        const curr = deliveryByDay.get(d);
        if (!curr || rank[so.priority] > rank[curr]) {
          deliveryByDay.set(d, so.priority);
        }
      }
    });

    const cells: Array<{ day: number; inMonth: boolean; priority?: SalesOrder['priority'] }> = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ day: prevMonthDays - i, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, inMonth: true, priority: deliveryByDay.get(d) });
    }
    while (cells.length < 35) {
      cells.push({ day: cells.length - (startOffset + daysInMonth) + 1, inMonth: false });
    }
    const label = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    return { cells, label };
  }, [calCursor, db.salesOrders]);

  const gridColor = isLight ? '#E4E8EE' : '#22272E';
  const tickColor = isLight ? '#5C6773' : '#86909C';
  const tooltipStyle = {
    backgroundColor: isLight ? '#FFFFFF' : '#121314',
    border: isLight ? '1px solid #D4DCE4' : '1px solid #323942',
    borderRadius: '10px',
    fontSize: '12px',
    color: isLight ? '#14191F' : '#F2F4F6',
  };

  const flowSteps = [
    { label: 'Sales Order', sub: 'Order created by sales team', icon: <ClipboardList className="h-3.5 w-3.5" />, section: 'sales_orders' as const },
    { label: 'Production Planning', sub: 'Plan & assign to production', icon: <Layers className="h-3.5 w-3.5" />, section: 'production_planning' as const },
    { label: 'Production Tracking', sub: 'Track at each stage/level', icon: <Factory className="h-3.5 w-3.5" />, section: 'production' as const },
    { label: 'Quality Control', sub: 'Quality check & approval', icon: <ShieldCheck className="h-3.5 w-3.5" />, section: 'quality_control' as const },
    { label: 'Final Production', sub: 'Final product ready', icon: <Package className="h-3.5 w-3.5" />, section: 'final_production' as const },
    { label: 'Tally Billing', sub: 'Generate bill in Tally', icon: <ReceiptIndianRupee className="h-3.5 w-3.5" />, section: 'tally_integration' as const },
  ];

  const recentOrders = db.salesOrders.slice(0, 5);

  return (
    <div className="space-y-4">
      {/* ==================== ROW 1: 5 KPI Cards ==================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 anim-rise anim-delay-1">
        <RefKpiCard
          title="Total Sales Orders"
          value={formatNumber(kpis.totalOrders)}
          sub="↗ 12% from last month"
          subColor="green"
          tone="green"
          backdrop="orders"
          icon={<ShoppingBag className="h-5 w-5" />}
          onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
        />
        <RefKpiCard
          title="Total Order Qty."
          value={formatNumber(kpis.totalOrderQty)}
          sub="Total Units"
          subColor="muted"
          tone="green"
          backdrop="quantity"
          icon={<Package className="h-5 w-5" />}
          onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
        />
        <RefKpiCard
          title="Produced Qty."
          value={formatNumber(kpis.producedQty)}
          sub={`${kpis.producedPct}% Completed`}
          subColor="green"
          tone="green"
          backdrop="production"
          icon={<TrendingUp className="h-5 w-5" />}
          onClick={() => roleDef.allowedSections.includes('production') && setActiveSection('production')}
        />
        <RefKpiCard
          title="Pending Qty."
          value={formatNumber(kpis.pendingQty)}
          sub={`${kpis.pendingPct}% Remaining`}
          subColor="red"
          tone="red"
          backdrop="pending"
          icon={<Hourglass className="h-5 w-5" />}
          onClick={() => roleDef.allowedSections.includes('production') && setActiveSection('production')}
        />
        <RefKpiCard
          title="Completed Orders"
          value={formatNumber(kpis.completedOrders)}
          sub="↗ 18% from last month"
          subColor="green"
          tone="green"
          backdrop="completed"
          icon={<ShieldCheck className="h-5 w-5" />}
          onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
        />
      </div>

      {/* ==================== ROW 2: Progress Chart + Donut + End-to-End Flow ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 anim-rise anim-delay-2">
        {/* Production Progress (Area Line) */}
        <Card className="xl:col-span-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Production Progress{' '}
              <span className="text-xs font-normal text-[#86909C]">(This Month)</span>
            </h3>
            <div className="w-[132px]">
              <CustomDropdown
                size="sm"
                ariaLabel="Chart range"
                value={chartMode}
                onChange={(val) => setChartMode(val as 'month' | 'shifts')}
                options={[
                  { value: 'month', label: 'This Month', dotColor: '#2FB463' },
                  { value: 'shifts', label: 'By Shift', dotColor: '#E59D2C' },
                ]}
              />
            </div>
          </div>
          <div className="h-[250px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'month' ? (
                <AreaChart data={db.productionTrend} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="refEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2FB463" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="#2FB463" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Produced"
                    stroke="#2FB463"
                    strokeWidth={2.5}
                    fill="url(#refEmeraldGrad)"
                    dot={{ r: 3.5, fill: '#121314', stroke: '#4CE088', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#2FB463', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : (
                <BarChart data={db.productionTrend} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="shiftA" name="Shift A" stackId="a" fill="#2FB463" />
                  <Bar dataKey="shiftB" name="Shift B" stackId="a" fill="#E59D2C" />
                  <Bar dataKey="shiftC" name="Shift C" stackId="a" fill="#52606D" radius={[3, 3, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Orders by Status (Donut + Right Side Legend) */}
        <Card className="xl:col-span-4 flex flex-col">
          <h3 className="font-display font-semibold text-sm text-[#F2F4F6] mb-3">
            Orders by Status
          </h3>
          <div className="flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative h-[196px] w-[196px] sm:h-[220px] sm:w-[220px] max-w-full shrink-0 mx-auto">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown.filter((s) => s.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={2}
                    stroke={isLight ? '#FFFFFF' : '#17191B'}
                    strokeWidth={2}
                  >
                    {statusBreakdown
                      .filter((s) => s.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-2xl font-bold text-[#F2F4F6] tabular-nums">
                  {kpis.totalOrders}
                </span>
                <span className="text-[11px] text-[#86909C]">Total</span>
              </div>
            </div>

            <div className="space-y-3 w-full sm:w-auto sm:min-w-[140px]">
              {statusBreakdown.map((item) => {
                const pct =
                  kpis.totalOrders > 0 ? ((item.value / kpis.totalOrders) * 100).toFixed(2) : '0.00';
                return (
                  <div key={item.name} className="flex items-start gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full mt-1 shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="leading-tight">
                      <p className="text-xs font-medium text-[#E5E9EE]">{item.name}</p>
                      <p className="text-[11px] font-mono text-[#86909C] mt-0.5 tabular-nums">
                        {item.value} ({pct}%)
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Production Flow (End to End Process) with real factory floor background photo */}
        <Card className="xl:col-span-3 relative overflow-hidden">
          <img
            src="/images/kpi-production.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center blur-[1px] scale-[1.04] opacity-[0.72]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#17191B] via-[#17191B]/76 to-[#17191B]/22 flow-photo-scrim"
          />

          <div className="relative z-10">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">Production Flow</h3>
            <p className="text-[11px] text-[#2FB463] font-medium mt-0.5">End to End Process</p>

            <div className="relative mt-4 space-y-3">
              {/* Vertical connector line */}
              <div className="absolute left-[13px] top-3 bottom-3 w-[1.5px] bg-gradient-to-b from-[#2FB463] via-[#2FB463]/55 to-[#2FB463]/20" />
              {flowSteps.map((step) => {
                const canGo = roleDef.allowedSections.includes(step.section);
                return (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => canGo && setActiveSection(step.section)}
                    className={`relative w-full text-left flex items-start gap-3 group ${
                      canGo ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span className="relative z-10 h-7 w-7 rounded-md bg-[#2FB463] text-white flex items-center justify-center shrink-0 shadow-[0_0_12px_-3px_rgba(47,180,99,0.85)] group-hover:scale-105 transition-transform">
                      {step.icon}
                    </span>
                    <div className="leading-tight min-w-0">
                      <p className="text-xs font-semibold text-[#F2F4F6] group-hover:text-[#2FB463] transition-colors truncate">
                        {step.label}
                      </p>
                      <p className="text-[10px] text-[#86909C] mt-0.5 truncate">{step.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* ==================== ROW 3: 4 Mini Sparkline Cards ==================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 anim-rise anim-delay-3">
        <SparklineCard
          label="Today's Production"
          value={formatNumber(kpis.todayProduction)}
          unit="Units"
          color="#2FB463"
          tone="green"
          backdrop="production"
          valueClass="text-[#F2F4F6]"
          data={sparklineProd}
        />
        <SparklineCard
          label="Today's Rejection"
          value={formatNumber(kpis.todayRejection)}
          unit="Units"
          color="#E0181B"
          tone="red"
          backdrop="rejection"
          valueClass="text-[#FF4D50]"
          data={sparklineRej}
        />
        <SparklineCard
          label="Today's Wastage"
          value={formatNumber(kpis.todayWastage)}
          unit="Units"
          color="#E59D2C"
          tone="amber"
          backdrop="wastage"
          valueClass="text-[#F3BA59]"
          data={sparklineWaste}
        />
        <SparklineCard
          label="Today's Orders"
          value={formatNumber(kpis.todayOrders)}
          unit="Orders"
          color="#2FB463"
          tone="green"
          backdrop="orders"
          valueClass="text-[#2FB463]"
          data={sparklineOrders}
        />
      </div>

      {/* ==================== ROW 4: Recent Orders + Top Products + Upcoming Deliveries ==================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 anim-rise anim-delay-4">
        {/* Recent Sales Orders */}
        <Card className="xl:col-span-5" padded={false}>
          <div className="px-5 py-4 flex items-center justify-between border-b border-[#23272D]">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">Recent Sales Orders</h3>
            <button
              onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
              className="text-xs font-medium text-[#2FB463] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[480px]">
              <thead>
                <tr className="border-b border-[#23272D] text-[10px] font-medium text-[#86909C]">
                  <th className="py-2.5 px-4">Order ID</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3 text-right">Qty.</th>
                  <th className="py-2.5 px-3">Delivery</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#20242A] text-xs">
                {recentOrders.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
                    className="hover:bg-[#1B1E22] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#2FB463] whitespace-nowrap">
                      {o.orderNumber}
                    </td>
                    <td className="py-3 px-3 text-[#E5E9EE] truncate max-w-[120px]">{o.customerName}</td>
                    <td className="py-3 px-3 text-[#9AA4B0] whitespace-nowrap">{o.productName}</td>
                    <td className="py-3 px-3 text-right font-mono text-[#F2F4F6] tabular-nums whitespace-nowrap">
                      {formatNumber(o.quantity)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#9AA4B0] whitespace-nowrap">
                      {formatShortDate(o.dueDate)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Badge tone={orderStatusTone(o.status)}>
                        {getOrderStatusLabel(o.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Top Products (By Order Qty.) */}
        <Card className="xl:col-span-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Top Products <span className="text-xs font-normal text-[#86909C]">(By Order Qty.)</span>
            </h3>
            <button
              onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
              className="text-xs font-medium text-[#2FB463] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {topProducts.map((item) => (
              <div
                key={item.name}
                className="group flex items-center gap-3 p-1.5 -mx-1.5 rounded-lg hover:bg-[#1D2024]/70 transition-colors"
              >
                <ProductBadgeIcon product={item.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-[#E5E9EE] truncate">{item.name}</span>
                    <span className="text-[11px] font-mono text-[#F2F4F6] tabular-nums whitespace-nowrap">
                      {formatNumber(item.qty)}{' '}
                      <span className="text-[#86909C] text-[10px]">({item.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#24282E] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#238D4D] to-[#3AD479] bar-shimmer transition-all duration-700"
                      style={{ width: `${Math.max(6, item.barPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Upcoming Deliveries Calendar */}
        <Card className="xl:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Upcoming Deliveries
              </h3>
              <button
                onClick={() => roleDef.allowedSections.includes('sales_orders') && setActiveSection('sales_orders')}
                className="text-[11px] font-medium text-[#2FB463] hover:underline whitespace-nowrap"
              >
                View All
              </button>
            </div>

            <div className="flex items-center justify-between mb-2.5">
              <button
                aria-label="Previous month"
                onClick={() =>
                  setCalCursor((c) =>
                    c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                  )
                }
                className="h-6 w-6 rounded flex items-center justify-center text-[#86909C] hover:text-[#F2F4F6] hover:bg-[#1D2024]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-xs font-semibold text-[#E5E9EE]">{calendarData.label}</span>
              <button
                aria-label="Next month"
                onClick={() =>
                  setCalCursor((c) =>
                    c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                  )
                }
                className="h-6 w-6 rounded flex items-center justify-center text-[#86909C] hover:text-[#F2F4F6] hover:bg-[#1D2024]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEKDAYS.map((d) => (
                <span key={d} className="text-[9px] font-mono text-[#6E7781]">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarData.cells.map((cell, i) => {
                const bg =
                  cell.priority === 'critical' || cell.priority === 'high'
                    ? 'bg-[#E0181B] text-white font-bold'
                    : cell.priority === 'medium'
                      ? 'bg-[#E59D2C] text-[#14110A] font-bold'
                      : cell.priority === 'low'
                        ? 'bg-[#2FB463] text-white font-bold'
                        : '';
                return (
                  <div
                    key={i}
                    className={`h-7 w-7 mx-auto rounded-full flex items-center justify-center text-[11px] font-mono tabular-nums ${
                      bg || (cell.inMonth ? 'text-[#C0C7D0]' : 'text-[#49515A]')
                    }`}
                  >
                    {cell.day}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#23272D] text-[10px] text-[#86909C]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#E0181B]" /> High Priority
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#E59D2C]" /> Medium
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2FB463]" /> Low
            </span>
          </div>
        </Card>
      </div>

      {/* ==================== ROW 5: Brand Quote Footer Banner ==================== */}
      <div className="relative rounded-xl bg-[#17191B] border border-[#272C32] px-4 sm:px-6 py-4 overflow-hidden flex items-center justify-between gap-3 sm:gap-4 anim-rise anim-delay-5">
        <div className="flex items-center gap-3 min-w-0 relative z-10">
          <span className="font-display text-3xl leading-none text-[#2FB463] font-bold select-none">
            &ldquo;
          </span>
          <p className="font-display text-xs sm:text-sm md:text-[15px] font-medium text-[#E5E9EE]">
            From Sales Order to Tally Billing &mdash; Complete Production Visibility at Every Step.&rdquo;
          </p>
        </div>

        {/* Minimal emerald factory skyline line-art */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 54"
          className="hidden md:block h-12 w-60 shrink-0 opacity-70"
          fill="none"
        >
          <path
            d="M4 50V30L30 20V34L58 20V34L86 20V50M94 50V14H112V50M120 50V24H162V50M170 50V18L192 8V50M200 50V28H256V50M0 50H260"
            stroke="#2FB463"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="136" cy="36" r="4" stroke="#2FB463" strokeWidth="1.2" />
          <circle cx="148" cy="36" r="4" stroke="#2FB463" strokeWidth="1.2" />
        </svg>

        <CalendarCheck2 className="hidden" aria-hidden="true" />
        <CheckCircle2 className="hidden" aria-hidden="true" />
      </div>
    </div>
  );
}

/* ==================== Internal Reusable Sub-Components ==================== */

function RefKpiCard({
  title,
  value,
  sub,
  subColor,
  tone,
  backdrop,
  icon,
  onClick,
}: {
  title: string;
  value: string;
  sub: string;
  subColor: 'green' | 'red' | 'muted';
  tone: 'green' | 'red';
  backdrop: BackdropKind;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  const iconBox =
    tone === 'green'
      ? 'bg-[#2FB463] text-white shadow-[0_6px_16px_-6px_rgba(47,180,99,0.75)]'
      : 'bg-[#E0181B] text-white shadow-[0_6px_16px_-6px_rgba(224,24,27,0.75)]';
  const subCls =
    subColor === 'green'
      ? 'text-[#2FB463]'
      : subColor === 'red'
        ? 'text-[#FF4D50]'
        : 'text-[#86909C]';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`group relative overflow-hidden rounded-xl bg-[#17191B] border border-[#272C32] p-4 flex items-center gap-3.5 transition-all duration-200 hover:-translate-y-[2px] ${
        tone === 'red' ? 'hover:border-[#E0181B]/55' : 'hover:border-[#2FB463]/55'
      } ${onClick ? 'cursor-pointer' : ''} shadow-panel`}
    >
      <CardBackdrop kind={backdrop} tone={tone} className="group-hover:opacity-100" />
      <div className={`relative z-10 h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${iconBox}`}>
        {icon}
      </div>
      <div className="relative z-10 min-w-0">
        <p className="text-[11px] text-[#9AA4B0] truncate">{title}</p>
        <p className="font-display text-[22px] font-bold text-[#F2F4F6] leading-tight tabular-nums mt-0.5">
          {value}
        </p>
        <p className={`text-[10px] font-medium mt-0.5 truncate ${subCls}`}>{sub}</p>
      </div>
    </div>
  );
}

function SparklineCard({
  label,
  value,
  unit,
  color,
  tone,
  backdrop,
  valueClass,
  data,
}: {
  label: string;
  value: string;
  unit: string;
  color: string;
  tone: 'green' | 'red' | 'amber';
  backdrop: BackdropKind;
  valueClass: string;
  data: Array<{ v: number }>;
}) {
  return (
    <div
      className={`group relative overflow-hidden rounded-xl bg-[#17191B] border border-[#272C32] px-4 py-3.5 flex items-end justify-between gap-3 transition-all duration-200 hover:-translate-y-[2px] shadow-panel ${
        tone === 'red'
          ? 'hover:border-[#E0181B]/55'
          : tone === 'amber'
            ? 'hover:border-[#E59D2C]/55'
            : 'hover:border-[#2FB463]/55'
      }`}
    >
      <CardBackdrop kind={backdrop} tone={tone} />
      <div className="relative z-10">
        <p className="text-[11px] text-[#9AA4B0]">{label}</p>
        <p className={`font-display text-2xl font-bold tabular-nums leading-tight mt-1 ${valueClass}`}>
          {value}
        </p>
        <p className="text-[10px] text-[#6E7781] mt-0.5">{unit}</p>
      </div>
      <div className="relative z-10 h-11 w-24 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <Bar dataKey="v" fill={color} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
