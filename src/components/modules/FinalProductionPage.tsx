import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Search,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { PRODUCT_CATALOG, ProductType } from '../../types/erp';
import { Button, Card, EmptyState, ProductBadgeIcon } from '../ui';
import { formatINR, formatNumber } from '../../utils/format';

type SimpleFilter = 'all' | 'pending' | 'done';

export function FinalProductionPage() {
  const { db, user, finalizeProductionOrder, setActiveSection } = useERP();
  const [filter, setFilter] = useState<SimpleFilter>('all');
  const [search, setSearch] = useState('');

  const canFinalize =
    user?.role === 'admin' || user?.role === 'production_manager';
  const canOpenTally =
    user?.role === 'admin' || user?.role === 'accountant';

  const rows = useMemo(() => {
    return db.salesOrders.map((so) => {
      const wo = db.workOrders.find((w) => w.salesOrderId === so.id);
      const qcAccepted = wo
        ? db.inspections
            .filter((q) => q.workOrderNumber === wo.workOrderNumber && q.status === 'passed')
            .reduce((s, q) => s + q.passedQty, 0)
        : 0;
      const unitLabel = PRODUCT_CATALOG[so.productName as ProductType]?.unitLabel ?? 'pcs';
      const readyQty = Math.min(
        so.quantity,
        Math.max(so.producedQuantity, wo?.producedQty ?? 0, qcAccepted)
      );
      const pct = Math.round((readyQty / Math.max(1, so.quantity)) * 100);
      const isDone = so.status === 'completed';
      const isDelayed = !isDone && so.status === 'delayed';

      const statusText = isDone
        ? 'Done'
        : isDelayed
          ? 'Delayed'
          : readyQty > 0
            ? 'In Progress'
            : 'Not Started';

      return { so, unitLabel, readyQty, pct, isDone, isDelayed, statusText };
    });
  }, [db.salesOrders, db.workOrders, db.inspections]);

  const totals = useMemo(() => {
    const target = rows.reduce((s, r) => s + r.so.quantity, 0);
    const ready = rows.reduce((s, r) => s + r.readyQty, 0);
    const done = rows.filter((r) => r.isDone).length;
    const pending = rows.length - done;
    const pct = target > 0 ? Math.round((ready / target) * 100) : 0;
    return { target, ready, done, pending, pct };
  }, [rows]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => {
        const okTab =
          filter === 'all' ? true : filter === 'done' ? r.isDone : !r.isDone;
        const okQuery =
          !q ||
          r.so.orderNumber.toLowerCase().includes(q) ||
          r.so.customerName.toLowerCase().includes(q) ||
          r.so.productName.toLowerCase().includes(q);
        return okTab && okQuery;
      })
      .sort((a, b) => Number(a.isDone) - Number(b.isDone));
  }, [rows, filter, search]);

  return (
    <div className="space-y-4 anim-rise">
      {/* Ultra-Simple Summary Line */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <div className="shrink-0">
            <span className="font-display text-2xl sm:text-3xl font-bold text-[#2FB463] tabular-nums leading-none">
              {totals.pct}%
            </span>
            <p className="text-[11px] text-[#86909C] mt-0.5">Ready</p>
          </div>
          <div className="h-9 w-px bg-[#272C32] shrink-0" />
          <div className="min-w-0 flex-1 max-w-xs">
            <p className="text-xs sm:text-sm font-semibold text-[#F2F4F6] truncate">
              {formatNumber(totals.ready)} / {formatNumber(totals.target)} units ready
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#24282E] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2FB463] transition-all duration-700"
                style={{ width: `${totals.pct}%` }}
              />
            </div>
          </div>
        </div>

        {canOpenTally && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveSection('tally_integration')}
          >
            Tally Billing
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Single Clean Checklist Card */}
      <Card padded={false} className="overflow-hidden">
        {/* Minimal Filter + Search Header */}
        <div className="px-4 py-3 border-b border-[#24282E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { key: 'all', label: `All (${rows.length})` },
              { key: 'pending', label: `Pending (${totals.pending})` },
              { key: 'done', label: `Done (${totals.done})` },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  filter === tab.key
                    ? 'bg-[#2FB463] text-white'
                    : 'text-[#86909C] hover:text-[#F2F4F6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="h-3.5 w-3.5 text-[#86909C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order..."
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#121314] border border-[#262B31] text-xs text-[#F2F4F6] placeholder-[#6E7781] focus:outline-none focus:border-[#2FB463]"
            />
          </div>
        </div>

        {/* Clean Minimal Rows */}
        {visibleRows.length === 0 ? (
          <EmptyState
            icon={<Check className="h-6 w-6 text-[#2FB463]" />}
            title="No orders found"
            description="Try a different filter or search."
          />
        ) : (
          <div className="divide-y divide-[#23272D]">
            {visibleRows.map((r) => {
              const dotCls = r.isDone
                ? 'bg-[#2FB463]'
                : r.isDelayed
                  ? 'bg-[#E0181B]'
                  : r.readyQty > 0
                    ? 'bg-[#E59D2C]'
                    : 'bg-[#6E7781]';

              const barCls = r.isDelayed ? 'bg-[#E0181B]' : 'bg-[#2FB463]';

              return (
                <div
                  key={r.so.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 hover:bg-[#1B1E22] transition-colors"
                >
                  {/* 1. Order */}
                  <div className="flex items-center gap-3 min-w-0 sm:flex-1">
                    <ProductBadgeIcon product={r.so.productName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F2F4F6] truncate">
                        {r.so.customerName}
                      </p>
                      <p className="text-[11px] text-[#86909C] truncate">
                        {r.so.orderNumber} · {r.so.productName} · {formatINR(r.so.totalAmount)}
                      </p>
                    </div>
                  </div>

                  {/* 2. Progress */}
                  <div className="flex items-center gap-3 sm:w-56 shrink-0">
                    <div className="h-1.5 flex-1 rounded-full bg-[#24282E] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barCls}`}
                        style={{ width: `${r.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs text-[#86909C] sm:w-24 text-right shrink-0 tabular-nums">
                      <strong className="text-[#F2F4F6]">{formatNumber(r.readyQty)}</strong>/{formatNumber(r.so.quantity)}
                    </span>
                  </div>

                  {/* 3. Status */}
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#F2F4F6] sm:w-28 shrink-0">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${dotCls}`} />
                    <span>{r.statusText}</span>
                  </div>

                  {/* 4. Action */}
                  <div className="sm:w-32 flex sm:justify-end shrink-0">
                    {r.isDone ? (
                      canOpenTally ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveSection('tally_integration')}
                        >
                          Bill
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <span className="text-xs font-semibold text-[#2FB463] inline-flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Done
                        </span>
                      )
                    ) : canFinalize ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => finalizeProductionOrder(r.so.id, r.so.quantity)}
                      >
                        Mark Done
                      </Button>
                    ) : (
                      <span className="text-xs text-[#86909C]">Pending</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
