import { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Phone,
  Plus,
  Send,
} from 'lucide-react';
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { PRODUCT_TYPES } from '../../types/erp';
import { Badge, Button, Card, MetricTile, ProductBadgeIcon, ProgressBar } from '../ui';
import {
  formatINR,
  formatNumber,
  formatShortDate,
  getOrderStatusLabel,
} from '../../utils/format';
import { orderStatusTone, priorityTone } from '../../utils/badges';

const RING_COLORS = ['#2FB463', '#0EA5A4', '#3B82F6', '#E59D2C', '#8B5CF6', '#EC4899', '#64748B'];

export function SalesDashboard() {
  const { db, user, setActiveSection, sendOrderToProduction } = useERP();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const stats = useMemo(() => {
    const pipelineValue = db.salesOrders.reduce((s, o) => s + o.totalAmount, 0);
    const openOrders = db.salesOrders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length;
    const delayed = db.salesOrders.filter((o) => o.status === 'delayed').length;
    const completedValue = db.salesOrders
      .filter((o) => o.status === 'completed')
      .reduce((s, o) => s + o.totalAmount, 0);
    return { pipelineValue, openOrders, delayed, completedValue };
  }, [db.salesOrders]);

  // Unique Sales Pipeline Funnel (Pending → Confirmed → Production → QC → Completed)
  const funnelSteps = useMemo(() => {
    const total = Math.max(1, db.salesOrders.length);
    const stages = [
      { label: 'Pending Approval', count: db.salesOrders.filter((o) => o.status === 'pending').length, color: '#E59D2C' },
      { label: 'Confirmed Orders', count: db.salesOrders.filter((o) => o.status === 'confirmed').length, color: '#3B82F6' },
      { label: 'In Production', count: db.salesOrders.filter((o) => o.status === 'in_production').length, color: '#0EA5A4' },
      { label: 'QC / Delayed', count: db.salesOrders.filter((o) => o.status === 'quality_check' || o.status === 'delayed').length, color: '#E0181B' },
      { label: 'Dispatched & Won', count: db.salesOrders.filter((o) => o.status === 'completed').length, color: '#2FB463' },
    ];
    return stages.map((st) => ({
      ...st,
      pct: Math.round((st.count / total) * 100),
      val: db.salesOrders
        .filter((o) => {
          if (st.label === 'Pending Approval') return o.status === 'pending';
          if (st.label === 'Confirmed Orders') return o.status === 'confirmed';
          if (st.label === 'In Production') return o.status === 'in_production';
          if (st.label === 'QC / Delayed') return o.status === 'quality_check' || o.status === 'delayed';
          return o.status === 'completed';
        })
        .reduce((s, o) => s + o.totalAmount, 0),
    }));
  }, [db.salesOrders]);

  // Unique Radial Ring Share Chart by Product
  const productRadial = useMemo(() => {
    const items = PRODUCT_TYPES.map((prod, idx) => {
      const value = db.salesOrders
        .filter((o) => o.productName === prod)
        .reduce((s, o) => s + o.totalAmount, 0);
      return { name: prod, value, fill: RING_COLORS[idx % RING_COLORS.length] };
    })
      .filter((x) => x.value > 0)
      .sort((a, b) => a.value - b.value);
    return items;
  }, [db.salesOrders]);

  const maxProductVal = Math.max(1, ...productRadial.map((p) => p.value));

  const unscheduled = useMemo(() => {
    const plannedIds = new Set(db.workOrders.map((w) => w.salesOrderId));
    return db.salesOrders.filter(
      (o) => !plannedIds.has(o.id) && o.status !== 'completed' && o.status !== 'cancelled'
    );
  }, [db.salesOrders, db.workOrders]);

  const upcomingDeliveries = useMemo(() => {
    return [...db.salesOrders]
      .filter((o) => o.status !== 'completed')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [db.salesOrders]);

  return (
    <div className="space-y-5 anim-rise">
      {/* Sales Header */}
      <div className="rounded-2xl bg-[#17191B] border border-[#272C32] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-panel">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#2FB463] font-bold">
            Commercial &amp; Orders Desk
          </p>
          <h2 className="font-display text-xl font-bold text-[#F2F4F6] mt-1">
            Hello, {user?.name.split(' ')[0]} &mdash; Manage Client Orders &amp; Dispatches
          </h2>
          <p className="text-xs text-[#86909C] mt-0.5">
            Track deal funnel stages, product mix share, and release confirmed orders to planning.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => setActiveSection('sales_orders')}
        >
          Manage Sales Orders
        </Button>
      </div>

      {/* 4 Crisp Real-Photo KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricTile
          label="Order Pipeline Value"
          value={formatINR(stats.pipelineValue, true)}
          sublabel={`${db.salesOrders.length} total orders`}
          backdrop="orders"
          tone="green"
        />
        <MetricTile
          label="Open Active Orders"
          value={stats.openOrders}
          sublabel="In progress / pending"
          backdrop="quantity"
          tone="green"
        />
        <MetricTile
          label="Closed Revenue"
          value={formatINR(stats.completedValue, true)}
          sublabel="Dispatched orders"
          backdrop="completed"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Delayed Deliveries"
          value={stats.delayed}
          sublabel="Needs client follow-up"
          backdrop="pending"
          tone={stats.delayed > 0 ? 'red' : 'green'}
          valueClassName={stats.delayed > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
      </div>

      {/* UNIQUE Visualization Row: Order Funnel + Radial Ring Product Share */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Horizontal Order Pipeline Funnel */}
        <Card className="xl:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Sales Order Pipeline Funnel
              </h3>
              <p className="text-[11px] text-[#86909C]">Stage-by-stage order count &amp; INR value</p>
            </div>
            <button
              onClick={() => setActiveSection('reports')}
              className="text-xs font-medium text-[#2FB463] hover:underline"
            >
              Sales Report
            </button>
          </div>
          <div className="space-y-3.5">
            {funnelSteps.map((step) => (
              <div key={step.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F2F4F6] flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: step.color }} />
                    {step.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#86909C]">
                    <strong className="text-[#F2F4F6]">{step.count}</strong> orders · {formatINR(step.val, true)}
                  </span>
                </div>
                <div className="h-7 rounded-lg bg-[#121314] border border-[#252A30] overflow-hidden p-1">
                  <div
                    className="h-full rounded-md flex items-center justify-end pr-2 text-[10px] font-mono font-bold text-white transition-all duration-700 bar-shimmer"
                    style={{
                      width: `${Math.max(step.count > 0 ? 16 : 0, step.pct)}%`,
                      backgroundColor: step.color,
                    }}
                  >
                    {step.pct > 0 ? `${step.pct}%` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Concentric Radial Rings — Accessory Revenue Share */}
        <Card className="xl:col-span-6 flex flex-col">
          <div className="mb-2">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Accessory Revenue Rings
            </h3>
            <p className="text-[11px] text-[#86909C]">Concentric radial share across product categories</p>
          </div>
          <div className="flex-1 flex flex-col sm:flex-row items-center gap-4">
            <div className="h-[220px] sm:h-[250px] w-full max-w-[260px] sm:w-[250px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                  cx="50%"
                  cy="50%"
                  innerRadius="22%"
                  outerRadius="96%"
                  barSize={10}
                  data={productRadial}
                  startAngle={180}
                  endAngle={-180}
                >
                  <PolarAngleAxis type="number" domain={[0, maxProductVal]} tick={false} />
                  <RadialBar
                    dataKey="value"
                    cornerRadius={8}
                    background={{ fill: isLight ? '#E7ECF1' : '#22262C' }}
                  />
                  <Tooltip
                    formatter={(v: number) => [formatINR(v), 'Revenue']}
                    contentStyle={{
                      backgroundColor: isLight ? '#FFFFFF' : '#121314',
                      border: isLight ? '1px solid #D4DCE4' : '1px solid #323942',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 w-full">
              {[...productRadial].reverse().map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0 text-[#E5E9EE]">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.fill }} />
                    <span className="truncate font-medium">{item.name}</span>
                  </span>
                  <span className="font-mono font-semibold text-[#F2F4F6] tabular-nums shrink-0">
                    {formatINR(item.value, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Unscheduled Release Queue + Delivery Follow-ups */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5" padded={false}>
          <div className="p-4 sm:p-5 border-b border-[#24282E] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Awaiting Production Release
              </h3>
              <p className="text-[11px] text-[#86909C]">Orders ready to send to Planning</p>
            </div>
            <Badge tone={unscheduled.length > 0 ? 'amber' : 'green'}>
              {unscheduled.length} pending
            </Badge>
          </div>
          <div className="divide-y divide-[#22272D] max-h-[280px] overflow-y-auto">
            {unscheduled.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#86909C]">
                All open orders are already connected to Production Planning!
              </p>
            ) : (
              unscheduled.map((so) => (
                <div key={so.id} className="p-4 flex items-center justify-between gap-3 hover:bg-[#1B1E22] transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2FB463]">{so.orderNumber}</span>
                      <Badge tone={priorityTone(so.priority)}>{so.priority}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-[#E5E9EE] truncate mt-1">{so.customerName}</p>
                    <p className="text-[11px] text-[#86909C]">
                      {so.productName} · {formatNumber(so.quantity)} units
                    </p>
                  </div>
                  <Button variant="primary" size="sm" icon={<Send className="h-3 w-3" />} onClick={() => sendOrderToProduction(so.id)}>
                    Send
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="xl:col-span-7" padded={false}>
          <div className="p-4 sm:p-5 border-b border-[#24282E] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#2FB463]" />
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Customer Delivery Follow-Up Queue
              </h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('sales_orders')}>
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-5">
            {upcomingDeliveries.slice(0, 4).map((o) => (
              <div
                key={o.id}
                onClick={() => setActiveSection('sales_orders')}
                className="group cursor-pointer rounded-xl bg-[#121314] border border-[#262B31] hover:border-[#2FB463]/55 p-3.5 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProductBadgeIcon product={o.productName} />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#2FB463]">{o.orderNumber}</p>
                      <p className="text-xs font-semibold text-[#F2F4F6] truncate">{o.customerName}</p>
                    </div>
                  </div>
                  <Badge tone={orderStatusTone(o.status)}>{getOrderStatusLabel(o.status)}</Badge>
                </div>
                <p className="text-[11px] text-[#86909C] mt-2 flex items-center gap-1.5 truncate">
                  <Phone className="h-3 w-3 shrink-0" />
                  {o.contact}
                </p>
                <div className="mt-2.5">
                  <ProgressBar value={o.producedQuantity} max={o.quantity} tone={o.status === 'delayed' ? 'red' : 'green'} height="xs" showLabel />
                </div>
                <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-[#86909C]">
                  <span>{o.productName}</span>
                  <span className={o.status === 'delayed' ? 'text-[#FF5A5D] font-bold' : ''}>
                    Due {formatShortDate(o.dueDate)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
