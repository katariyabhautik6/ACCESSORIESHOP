import { useMemo } from 'react';
import {
  ArrowRight,
  ReceiptIndianRupee,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { Badge, Button, Card, MetricTile, ProductBadgeIcon } from '../ui';
import { formatINR, formatNumber, formatShortDate } from '../../utils/format';
import { invoiceStatusTone } from '../../utils/badges';

export function AccountantDashboard() {
  const { db, setActiveSection } = useERP();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const summary = useMemo(() => {
    const billed = db.invoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = db.invoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.totalAmount, 0);
    const overdue = db.invoices
      .filter((i) => i.status === 'overdue')
      .reduce((s, i) => s + i.totalAmount, 0);
    const issued = db.invoices
      .filter((i) => i.status === 'issued' || i.status === 'draft')
      .reduce((s, i) => s + i.totalAmount, 0);
    const demoTotal = db.tallyTransfers.reduce((s, t) => s + t.totalAmount, 0);
    const readyToTransfer = db.salesOrders.filter(
      (so) =>
        (so.status === 'completed' || so.producedQuantity > 0) &&
        !db.tallyTransfers.some((t) => t.salesOrderId === so.id)
    );
    const collectionRate = billed > 0 ? Math.round((collected / billed) * 100) : 0;
    return { billed, collected, overdue, issued, demoTotal, readyToTransfer, collectionRate };
  }, [db]);

  // Unique smooth cumulative cashflow curve
  const cashflowCurve = useMemo(() => {
    const sorted = [...db.invoices].sort((a, b) => a.issuedDate.localeCompare(b.issuedDate));
    let cumBilled = 0;
    let cumCollected = 0;
    return sorted.map((inv) => {
      cumBilled += inv.totalAmount;
      if (inv.status === 'paid') cumCollected += inv.totalAmount;
      return {
        label: formatShortDate(inv.issuedDate),
        billed: cumBilled,
        collected: cumCollected,
      };
    });
  }, [db.invoices]);

  const segments = [
    { name: 'Collected', value: summary.collected, color: '#2FB463' },
    { name: 'Issued / Draft', value: summary.issued, color: '#E59D2C' },
    { name: 'Overdue', value: summary.overdue, color: '#E0181B' },
    { name: 'Tally Sync', value: summary.demoTotal, color: '#0EA5A4' },
  ];
  const segTotal = Math.max(1, segments.reduce((s, x) => s + x.value, 0));

  // Semi-circle SVG gauge stroke math
  const radius = 58;
  const halfCirc = Math.PI * radius;
  const gaugeOffset = halfCirc - (summary.collectionRate / 100) * halfCirc;

  return (
    <div className="space-y-5 anim-rise">
      {/* Finance Header */}
      <div className="rounded-2xl bg-[#17191B] border border-[#272C32] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-panel">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#2FB463] font-bold">
              Finance, GST Billing &amp; Tally Review
            </p>
            <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#E59D2C]/18 text-[#E59D2C] border border-[#E59D2C]/40">
              LOCAL SIMULATION
            </span>
          </div>
          <h2 className="font-display text-xl font-bold text-[#F2F4F6] mt-1">
            Completed Production Review &amp; Receivables
          </h2>
          <p className="text-xs text-[#86909C] mt-0.5">
            Track collection efficiency, GST cashflow curve, and simulate Tally voucher transfers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<ReceiptIndianRupee className="h-4 w-4" />} onClick={() => setActiveSection('billing')}>
            Billing &amp; GST
          </Button>
          <Button variant="primary" icon={<RefreshCw className="h-4 w-4" />} onClick={() => setActiveSection('tally_integration')}>
            Tally Integration
          </Button>
        </div>
      </div>

      {/* 4 Crisp Real-Photo Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricTile
          label="Total Invoiced (GST)"
          value={formatINR(summary.billed, true)}
          sublabel={`${db.invoices.length} invoices`}
          backdrop="billing"
          tone="green"
        />
        <MetricTile
          label="Collected Payments"
          value={formatINR(summary.collected, true)}
          sublabel={`${summary.collectionRate}% collected`}
          backdrop="completed"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Overdue Receivables"
          value={formatINR(summary.overdue, true)}
          sublabel="Follow-up required"
          backdrop="pending"
          tone={summary.overdue > 0 ? 'red' : 'green'}
          valueClassName={summary.overdue > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
        <MetricTile
          label="Pending Tally Transfers"
          value={summary.readyToTransfer.length}
          sublabel="Completed orders queued"
          backdrop="orders"
          tone={summary.readyToTransfer.length > 0 ? 'amber' : 'green'}
        />
      </div>

      {/* UNIQUE Visualization Row: Semi-Circle Gauge + Segmented Strip & Cumulative Cashflow Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Semi-Circle Collection Health Gauge + Horizontal Segmented Breakdown */}
        <Card className="xl:col-span-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Collection Health Gauge
            </h3>
            <p className="text-[11px] text-[#86909C]">Share of total GST invoices collected</p>
          </div>

          <div className="flex flex-col items-center my-4">
            <svg viewBox="0 0 160 95" className="w-full max-w-[208px] h-auto">
              <path
                d="M22 80 A58 58 0 0 1 138 80"
                fill="none"
                stroke={isLight ? '#E2E7EE' : '#262B31'}
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M22 80 A58 58 0 0 1 138 80"
                fill="none"
                stroke="#2FB463"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={halfCirc}
                strokeDashoffset={gaugeOffset}
                className="transition-all duration-700"
              />
              <text x="80" y="66" textAnchor="middle" className="font-display font-bold text-[26px]" fill={isLight ? '#111820' : '#F2F4F6'}>
                {summary.collectionRate}%
              </text>
              <text x="80" y="84" textAnchor="middle" className="font-mono text-[9px] uppercase" fill={isLight ? '#4D5866' : '#86909C'}>
                Collected Ratio
              </text>
            </svg>
          </div>

          {/* Horizontal Segmented Allocation Strip */}
          <div className="space-y-3">
            <div className="h-3.5 rounded-full overflow-hidden flex bg-[#24282E]">
              {segments.map((seg) => (
                <div
                  key={seg.name}
                  style={{ width: `${(seg.value / segTotal) * 100}%`, backgroundColor: seg.color }}
                  title={`${seg.name}: ${formatINR(seg.value)}`}
                  className="h-full transition-all duration-700"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2.5 text-xs">
              {segments.map((seg) => (
                <div key={seg.name} className="flex items-center justify-between gap-2 rounded-lg bg-[#121314] border border-[#252A30] px-2.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#C0C7D0] truncate">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.name}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#F2F4F6] shrink-0">
                    {formatINR(seg.value, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Smooth Cumulative Cashflow Wave Curve */}
        <Card className="xl:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Cumulative Billed vs Collected Curve
              </h3>
              <p className="text-[11px] text-[#86909C]">Running GST invoice total against reconciled receipts</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="inline-flex items-center gap-1 text-[#E59D2C]">
                <span className="h-2 w-2 rounded-full bg-[#E59D2C]" /> Billed
              </span>
              <span className="inline-flex items-center gap-1 text-[#2FB463]">
                <span className="h-2 w-2 rounded-full bg-[#2FB463]" /> Collected
              </span>
            </div>
          </div>
          <div className="h-[270px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashflowCurve} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="billedWave" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E59D2C" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#E59D2C" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="collectedWave" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2FB463" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#2FB463" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isLight ? '#E4E8EE' : '#22272E'} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: isLight ? '#4D5866' : '#86909C', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isLight ? '#4D5866' : '#86909C', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: number) => [formatINR(v), '']}
                  contentStyle={{
                    backgroundColor: isLight ? '#FFFFFF' : '#121314',
                    border: isLight ? '1px solid #D4DCE4' : '1px solid #323942',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="billed" name="Cumulative Billed" stroke="#E59D2C" strokeWidth={2.2} fill="url(#billedWave)" />
                <Area type="monotone" dataKey="collected" name="Cumulative Collected" stroke="#2FB463" strokeWidth={2.4} fill="url(#collectedWave)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Tally Queue + Recent Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5" padded={false}>
          <div className="p-5 border-b border-[#24282E] flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Ready for Tally Transfer
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('tally_integration')}>
              Open <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="divide-y divide-[#22272D] max-h-[260px] overflow-y-auto">
            {summary.readyToTransfer.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#2FB463]">
                All ready orders have been simulated in Tally!
              </p>
            ) : (
              summary.readyToTransfer.map((so) => {
                const qty = Math.min(so.quantity, so.producedQuantity || so.quantity);
                const estTotal = Math.round(qty * so.unitPrice * (1 + db.settings.gstRatePercent / 100));
                return (
                  <div key={so.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#1B1E22] transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductBadgeIcon product={so.productName} />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-[#2FB463]">{so.orderNumber}</p>
                        <p className="text-xs font-semibold text-[#F2F4F6] truncate">{so.customerName}</p>
                        <p className="text-[10px] font-mono text-[#86909C]">Qty: {formatNumber(qty)}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-bold text-[#F2F4F6]">{formatINR(estTotal)}</p>
                      <button
                        onClick={() => setActiveSection('tally_integration')}
                        className="text-[10px] font-medium text-[#2FB463] hover:underline"
                      >
                        Transfer →
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="xl:col-span-7" padded={false}>
          <div className="p-5 border-b border-[#24282E] flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Recent Invoices &amp; Payment Status
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('billing')}>
              Manage All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                  <th className="py-2.5 px-4">Invoice #</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-3">Due</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22272D] text-xs">
                {db.invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#1B1E22] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#F2F4F6]">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 text-[#E5E9EE]">{inv.customerName}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#86909C]">{formatShortDate(inv.dueDate)}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#2FB463]">{formatINR(inv.totalAmount)}</td>
                    <td className="py-3 px-4 text-right">
                      <Badge tone={invoiceStatusTone(inv.status)} dot>{inv.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
