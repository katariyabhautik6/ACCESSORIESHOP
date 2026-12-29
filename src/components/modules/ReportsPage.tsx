import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  Factory,
  Layers,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { PRODUCT_TYPES } from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MetricTile,
  Select,
} from '../ui';
import {
  exportToCSV,
  formatINR,
  formatNumber,
  formatShortDate,
  getOrderStatusLabel,
} from '../../utils/format';
import { invoiceStatusTone, orderStatusTone } from '../../utils/badges';
import { getStageStatusLabel, summarizeWorkOrder } from '../../utils/workflow';

type ReportTab =
  | 'sales'
  | 'order_production'
  | 'stage_production'
  | 'rejection'
  | 'billing';

export function ReportsPage() {
  const { db, user } = useERP();

  // Role-aware default report tab
  const availableTabs = useMemo(() => {
    const all: Array<{ id: ReportTab; label: string; icon: React.ReactNode }> = [
      { id: 'sales', label: 'Sales Reports', icon: <ShoppingBag className="h-3.5 w-3.5" /> },
      { id: 'order_production', label: 'Order-wise Production', icon: <Factory className="h-3.5 w-3.5" /> },
      { id: 'stage_production', label: 'Stage-wise Production', icon: <Layers className="h-3.5 w-3.5" /> },
      { id: 'rejection', label: 'Rejection & Wastage', icon: <AlertTriangle className="h-3.5 w-3.5" /> },
      { id: 'billing', label: 'Billing & Tally', icon: <ReceiptIndianRupee className="h-3.5 w-3.5" /> },
    ];
    if (user?.role === 'sales_executive') return all.filter((t) => t.id === 'sales');
    if (user?.role === 'accountant') return all.filter((t) => t.id === 'billing' || t.id === 'sales');
    if (user?.role === 'production_manager') {
      return all.filter((t) => t.id !== 'billing');
    }
    return all;
  }, [user?.role]);

  const [tab, setTab] = useState<ReportTab>(() => availableTabs[0]?.id ?? 'sales');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const activeTab = availableTabs.some((t) => t.id === tab)
    ? tab
    : (availableTabs[0]?.id ?? 'sales');

  const q = search.trim().toLowerCase();

  // 1. Sales Report Rows
  const salesRows = useMemo(() => {
    return db.salesOrders.filter((o) => {
      const prodOk = productFilter === 'all' || o.productName === productFilter;
      const stOk = statusFilter === 'all' || o.status === statusFilter;
      const qOk =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.customerCity.toLowerCase().includes(q);
      return prodOk && stOk && qOk;
    });
  }, [db.salesOrders, productFilter, statusFilter, q]);

  // 2. Order-wise Production Report Rows
  const orderProdRows = useMemo(() => {
    return db.salesOrders
      .map((so) => {
        const wo = db.workOrders.find((w) => w.salesOrderId === so.id);
        const sum = wo ? summarizeWorkOrder(wo) : null;
        const produced = Math.max(so.producedQuantity, wo?.producedQty ?? 0);
        const pending = Math.max(0, so.quantity - produced);
        return {
          orderNumber: so.orderNumber,
          workOrderNumber: wo?.workOrderNumber ?? 'Unscheduled',
          customerName: so.customerName,
          productName: so.productName,
          targetQty: so.quantity,
          producedQty: produced,
          rejectedQty: sum?.totalRejected ?? 0,
          wastageQty: sum?.totalWastage ?? 0,
          pendingQty: pending,
          completionPct: Math.round((produced / Math.max(1, so.quantity)) * 100),
          status: wo?.status ?? 'pending',
          dueDate: so.dueDate,
        };
      })
      .filter((r) => {
        const prodOk = productFilter === 'all' || r.productName === productFilter;
        const stOk = statusFilter === 'all' || r.status === statusFilter;
        const qOk =
          !q ||
          r.orderNumber.toLowerCase().includes(q) ||
          r.workOrderNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q);
        return prodOk && stOk && qOk;
      });
  }, [db.salesOrders, db.workOrders, productFilter, statusFilter, q]);

  // 3. Stage-wise Production Report Rows
  const stageRows = useMemo(() => {
    return db.workOrders
      .flatMap((wo) =>
        wo.stages.map((st) => ({
          workOrderNumber: wo.workOrderNumber,
          salesOrderNumber: wo.salesOrderNumber,
          productName: wo.productName,
          sequence: st.sequence,
          stageName: st.name,
          operator: st.assignedOperator,
          machine: st.machine,
          inputQty: st.inputQty,
          producedQty: st.producedQty,
          rejectedQty: st.rejectedQty,
          wastageQty: st.wastageQty,
          pendingQty: st.pendingQty,
          status: st.status,
          updatedAt: st.updatedAt ?? '',
        }))
      )
      .filter((r) => {
        const prodOk = productFilter === 'all' || r.productName === productFilter;
        const stOk = statusFilter === 'all' || r.status === statusFilter;
        const qOk =
          !q ||
          r.workOrderNumber.toLowerCase().includes(q) ||
          r.salesOrderNumber.toLowerCase().includes(q) ||
          r.stageName.toLowerCase().includes(q) ||
          r.operator.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q);
        return prodOk && stOk && qOk;
      });
  }, [db.workOrders, productFilter, statusFilter, q]);

  // 4. Rejection & Wastage Report Rows (combined QC + Stage entries)
  const rejectionRows = useMemo(() => {
    const fromQc = db.inspections
      .filter((i) => i.failedQty > 0 || (i.wastageQty ?? 0) > 0)
      .map((i) => ({
        source: 'Quality Control',
        refCode: i.inspectionCode,
        orderRef: i.workOrderNumber,
        productName: i.productName,
        rejectedQty: i.failedQty,
        wastageQty: i.wastageQty ?? 0,
        reason: i.defectReason,
        actor: i.inspector,
        date: i.date,
        status: i.status,
      }));
    const fromStages = db.workOrders.flatMap((wo) =>
      wo.stages
        .filter((s) => s.rejectedQty > 0 || s.wastageQty > 0)
        .map((s) => ({
          source: `Stage: ${s.name}`,
          refCode: wo.workOrderNumber,
          orderRef: wo.salesOrderNumber,
          productName: wo.productName,
          rejectedQty: s.rejectedQty,
          wastageQty: s.wastageQty,
          reason: s.remarks || 'Stage rejection / scrap',
          actor: s.assignedOperator,
          date: s.updatedAt ? s.updatedAt.slice(0, 10) : wo.startDate,
          status: s.status,
        }))
    );
    return [...fromQc, ...fromStages].filter((r) => {
      const prodOk = productFilter === 'all' || r.productName === productFilter;
      const stOk = statusFilter === 'all' || r.status === statusFilter;
      const qOk =
        !q ||
        r.refCode.toLowerCase().includes(q) ||
        r.orderRef.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.actor.toLowerCase().includes(q);
      return prodOk && stOk && qOk;
    });
  }, [db.inspections, db.workOrders, productFilter, statusFilter, q]);

  // 5. Billing & Tally Report Rows
  const billingRows = useMemo(() => {
    return db.invoices
      .map((inv) => {
        const transfer = db.tallyTransfers.find((t) => t.salesOrderId === inv.salesOrderId);
        const so = db.salesOrders.find((o) => o.id === inv.salesOrderId);
        return {
          invoiceNumber: inv.invoiceNumber,
          voucherNumber: transfer?.voucherNumber ?? 'Not Transferred',
          salesOrderNumber: inv.salesOrderNumber,
          customerName: inv.customerName,
          customerGstin: inv.customerGstin,
          productName: so?.productName ?? 'Accessories',
          subtotal: inv.subtotal,
          gstAmount: inv.gstAmount,
          totalAmount: inv.totalAmount,
          status: inv.status,
          issuedDate: inv.issuedDate,
        };
      })
      .filter((r) => {
        const prodOk = productFilter === 'all' || r.productName === productFilter;
        const stOk = statusFilter === 'all' || r.status === statusFilter;
        const qOk =
          !q ||
          r.invoiceNumber.toLowerCase().includes(q) ||
          r.voucherNumber.toLowerCase().includes(q) ||
          r.salesOrderNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q);
        return prodOk && stOk && qOk;
      });
  }, [db.invoices, db.tallyTransfers, db.salesOrders, productFilter, statusFilter, q]);

  const handleExportCurrent = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (activeTab === 'sales') {
      exportToCSV(`ashop-sales-report-${stamp}.csv`, salesRows as unknown as Record<string, unknown>[], [
        { key: 'orderNumber', label: 'Order ID' },
        { key: 'customerName', label: 'Customer' },
        { key: 'contact', label: 'Contact' },
        { key: 'productName', label: 'Product' },
        { key: 'quantity', label: 'Order Qty' },
        { key: 'totalAmount', label: 'Amount (INR)' },
        { key: 'orderDate', label: 'Order Date' },
        { key: 'dueDate', label: 'Delivery Date' },
        { key: 'status', label: 'Status' },
      ]);
    } else if (activeTab === 'order_production') {
      exportToCSV(`ashop-order-production-${stamp}.csv`, orderProdRows as unknown as Record<string, unknown>[], [
        { key: 'orderNumber', label: 'Order ID' },
        { key: 'workOrderNumber', label: 'Work Order' },
        { key: 'customerName', label: 'Customer' },
        { key: 'productName', label: 'Product' },
        { key: 'targetQty', label: 'Target Qty' },
        { key: 'producedQty', label: 'Produced Qty' },
        { key: 'rejectedQty', label: 'Rejected Qty' },
        { key: 'wastageQty', label: 'Wastage Qty' },
        { key: 'pendingQty', label: 'Pending Qty' },
        { key: 'completionPct', label: 'Completion %' },
        { key: 'status', label: 'Status' },
      ]);
    } else if (activeTab === 'stage_production') {
      exportToCSV(`ashop-stage-production-${stamp}.csv`, stageRows as unknown as Record<string, unknown>[], [
        { key: 'workOrderNumber', label: 'Work Order' },
        { key: 'salesOrderNumber', label: 'Order ID' },
        { key: 'productName', label: 'Product' },
        { key: 'sequence', label: 'Seq' },
        { key: 'stageName', label: 'Stage' },
        { key: 'operator', label: 'Operator' },
        { key: 'machine', label: 'Machine' },
        { key: 'inputQty', label: 'Input Qty' },
        { key: 'producedQty', label: 'Produced Qty' },
        { key: 'rejectedQty', label: 'Rejected Qty' },
        { key: 'wastageQty', label: 'Wastage Qty' },
        { key: 'pendingQty', label: 'Pending Qty' },
        { key: 'status', label: 'Status' },
      ]);
    } else if (activeTab === 'rejection') {
      exportToCSV(`ashop-rejection-report-${stamp}.csv`, rejectionRows as unknown as Record<string, unknown>[], [
        { key: 'source', label: 'Source' },
        { key: 'refCode', label: 'Reference' },
        { key: 'orderRef', label: 'Order / WO' },
        { key: 'productName', label: 'Product' },
        { key: 'rejectedQty', label: 'Rejected Qty' },
        { key: 'wastageQty', label: 'Wastage Qty' },
        { key: 'reason', label: 'Defect / Reason' },
        { key: 'actor', label: 'Inspector / Operator' },
        { key: 'date', label: 'Date' },
        { key: 'status', label: 'Status' },
      ]);
    } else {
      exportToCSV(`ashop-billing-report-${stamp}.csv`, billingRows as unknown as Record<string, unknown>[], [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'voucherNumber', label: 'Tally Voucher' },
        { key: 'salesOrderNumber', label: 'Order ID' },
        { key: 'customerName', label: 'Customer' },
        { key: 'customerGstin', label: 'GSTIN' },
        { key: 'subtotal', label: 'Taxable (INR)' },
        { key: 'gstAmount', label: 'GST (INR)' },
        { key: 'totalAmount', label: 'Grand Total (INR)' },
        { key: 'status', label: 'Status' },
        { key: 'issuedDate', label: 'Issued Date' },
      ]);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setProductFilter('all');
    setStatusFilter('all');
  };

  const statusOptions =
    activeTab === 'sales'
      ? ['pending', 'confirmed', 'in_production', 'quality_check', 'completed', 'delayed']
      : activeTab === 'stage_production'
        ? ['pending', 'in_progress', 'on_hold', 'completed']
        : activeTab === 'billing'
          ? ['draft', 'issued', 'paid', 'overdue']
          : ['active', 'paused', 'completed', 'delayed', 'passed', 'rework', 'rejected'];

  const totalSalesValue = salesRows.reduce((s, r) => s + r.totalAmount, 0);
  const totalProduced = orderProdRows.reduce((s, r) => s + r.producedQty, 0);
  const totalRejected = rejectionRows.reduce((s, r) => s + r.rejectedQty, 0);
  const totalWastage = rejectionRows.reduce((s, r) => s + r.wastageQty, 0);
  const totalBilled = billingRows.reduce((s, r) => s + r.totalAmount, 0);

  return (
    <div className="space-y-5">
      {/* Dynamic KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="Sales Value"
          value={formatINR(totalSalesValue, true)}
          sublabel={`${salesRows.length} orders`}
          backdrop="orders"
          tone="green"
        />
        <MetricTile
          label="Produced Qty"
          value={formatNumber(totalProduced)}
          sublabel={`${orderProdRows.length} tracked orders`}
          backdrop="production"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Rejected / Wastage"
          value={`${formatNumber(totalRejected)} / ${formatNumber(totalWastage)}`}
          sublabel={`${rejectionRows.length} defect logs`}
          backdrop="rejection"
          tone={totalRejected > 0 ? 'red' : 'green'}
          valueClassName={totalRejected > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
        <MetricTile
          label="Total Billed (GST)"
          value={formatINR(totalBilled, true)}
          sublabel={`${billingRows.length} invoices`}
          backdrop="billing"
          tone="green"
        />
      </div>

      {/* Report Tabs + Search + Filters + CSV Export */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {availableTabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    setStatusFilter('all');
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 h-9 rounded-lg text-xs font-medium border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#2FB463] text-white border-[#2FB463] shadow-[0_6px_16px_-6px_rgba(47,180,99,0.7)]'
                      : 'bg-[#121314] text-[#C0C7D0] border-[#272C32] hover:border-[#2FB463]/50'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-[#23272D]">
            <div className="md:col-span-5">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, customer, product, operator, reason..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="md:col-span-3">
              <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
                <option value="all">All Products</option>
                {PRODUCT_TYPES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All Status</option>
                {statusOptions.map((st) => (
                  <option key={st} value={st}>{st.replace('_', ' ')}</option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2 flex items-center gap-2">
              {(search || productFilter !== 'all' || statusFilter !== 'all') && (
                <Button variant="ghost" size="icon" title="Reset filters" onClick={resetFilters}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                icon={<Download className="h-4 w-4" />}
                onClick={handleExportCurrent}
              >
                Export CSV
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Active Report Table */}
      <Card padded={false}>
        {activeTab === 'sales' && (
          salesRows.length === 0 ? (
            <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="No sales records match" description="Try clearing your filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3 text-right">Qty</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3">Delivery</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22272D] text-xs">
                  {salesRows.map((o) => (
                    <tr key={o.id} className="hover:bg-[#1B1E22] transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-[#2FB463]">{o.orderNumber}</td>
                      <td className="py-3 px-4 text-[#E5E9EE]">{o.customerName}</td>
                      <td className="py-3 px-4 text-[#9AA4B0]">{o.productName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(o.quantity)}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">{formatINR(o.totalAmount)}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#86909C]">{formatShortDate(o.dueDate)}</td>
                      <td className="py-3 px-4 text-right"><Badge tone={orderStatusTone(o.status)} dot>{getOrderStatusLabel(o.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'order_production' && (
          orderProdRows.length === 0 ? (
            <EmptyState icon={<Factory className="h-6 w-6" />} title="No production orders match" description="Try clearing your filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[940px]">
                <thead>
                  <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                    <th className="py-3 px-4">Order / WO</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3 text-right">Target</th>
                    <th className="py-3 px-3 text-right">Produced</th>
                    <th className="py-3 px-3 text-right">Rejected</th>
                    <th className="py-3 px-3 text-right">Wastage</th>
                    <th className="py-3 px-3 text-right">Pending</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22272D] text-xs">
                  {orderProdRows.map((r) => (
                    <tr key={r.orderNumber} className="hover:bg-[#1B1E22] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-[#2FB463]">{r.orderNumber}</p>
                        <p className="text-[10px] font-mono text-[#6E7781]">{r.workOrderNumber}</p>
                      </td>
                      <td className="py-3 px-4 text-[#E5E9EE]">{r.productName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(r.targetQty)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#2FB463] font-semibold tabular-nums">{formatNumber(r.producedQty)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#FF5A5D] tabular-nums">{formatNumber(r.rejectedQty)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#E59D2C] tabular-nums">{formatNumber(r.wastageQty)}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(r.pendingQty)}</td>
                      <td className="py-3 px-4 text-right"><Badge tone={r.status === 'completed' ? 'green' : r.status === 'delayed' ? 'red' : 'amber'}>{r.completionPct}% · {r.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'stage_production' && (
          stageRows.length === 0 ? (
            <EmptyState icon={<Layers className="h-6 w-6" />} title="No stage rows match" description="Try clearing your filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[980px]">
                <thead>
                  <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                    <th className="py-3 px-4">WO / Order</th>
                    <th className="py-3 px-4">Stage</th>
                    <th className="py-3 px-4">Operator</th>
                    <th className="py-3 px-3 text-right">Input</th>
                    <th className="py-3 px-3 text-right">Produced</th>
                    <th className="py-3 px-3 text-right">Rej / Waste</th>
                    <th className="py-3 px-3 text-right">Pending</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22272D] text-xs">
                  {stageRows.map((r, i) => (
                    <tr key={`${r.workOrderNumber}-${r.sequence}-${i}`} className="hover:bg-[#1B1E22] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-[#F2F4F6]">{r.workOrderNumber}</p>
                        <p className="text-[10px] font-mono text-[#6E7781]">{r.salesOrderNumber}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#E5E9EE] font-medium">{r.sequence}. {r.stageName}</p>
                        <p className="text-[10px] text-[#6E7781]">{r.productName}</p>
                      </td>
                      <td className="py-3 px-4 text-[#C0C7D0]">{r.operator}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(r.inputQty)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#2FB463] font-semibold tabular-nums">{formatNumber(r.producedQty)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#FF5A5D] tabular-nums">{formatNumber(r.rejectedQty)} / {formatNumber(r.wastageQty)}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(r.pendingQty)}</td>
                      <td className="py-3 px-4 text-right"><Badge tone={r.status === 'completed' ? 'green' : r.status === 'on_hold' ? 'red' : 'steel'}>{getStageStatusLabel(r.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'rejection' && (
          rejectionRows.length === 0 ? (
            <EmptyState icon={<AlertTriangle className="h-6 w-6" />} title="Zero rejections matching filter" description="All filtered production lots passed cleanly." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                    <th className="py-3 px-4">Source / Ref</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3 text-right">Rejected</th>
                    <th className="py-3 px-3 text-right">Wastage</th>
                    <th className="py-3 px-4">Defect / Reason</th>
                    <th className="py-3 px-4">By / Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22272D] text-xs">
                  {rejectionRows.map((r, idx) => (
                    <tr key={`${r.refCode}-${idx}`} className="hover:bg-[#1B1E22] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-[#FF5A5D]">{r.refCode}</p>
                        <p className="text-[10px] text-[#6E7781]">{r.source} · {r.orderRef}</p>
                      </td>
                      <td className="py-3 px-4 text-[#E5E9EE]">{r.productName}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#FF5A5D] tabular-nums">{formatNumber(r.rejectedQty)}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#E59D2C] tabular-nums">{formatNumber(r.wastageQty)}</td>
                      <td className="py-3 px-4 text-[#C0C7D0] max-w-[260px] truncate">{r.reason}</td>
                      <td className="py-3 px-4 text-[#86909C] whitespace-nowrap">{r.actor} · {formatShortDate(r.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'billing' && (
          billingRows.length === 0 ? (
            <EmptyState icon={<ReceiptIndianRupee className="h-6 w-6" />} title="No billing records match" description="Try clearing your filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Tally Voucher</th>
                    <th className="py-3 px-4">Customer / Order</th>
                    <th className="py-3 px-3 text-right">Taxable</th>
                    <th className="py-3 px-3 text-right">GST</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22272D] text-xs">
                  {billingRows.map((r) => (
                    <tr key={r.invoiceNumber} className="hover:bg-[#1B1E22] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#F2F4F6]">{r.invoiceNumber}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#2FB463]">{r.voucherNumber}</td>
                      <td className="py-3 px-4">
                        <p className="text-[#E5E9EE]">{r.customerName}</p>
                        <p className="text-[10px] font-mono text-[#6E7781]">{r.salesOrderNumber}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatINR(r.subtotal)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[#86909C] tabular-nums">{formatINR(r.gstAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#2FB463] tabular-nums">{formatINR(r.totalAmount)}</td>
                      <td className="py-3 px-4 text-right"><Badge tone={invoiceStatusTone(r.status)} dot>{r.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Card>
    </div>
  );
}
