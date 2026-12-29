import { useMemo } from 'react';
import {
  ArrowRight,
  Clock,
  Wrench,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { Badge, Button, Card, MetricTile, ProductBadgeIcon, ProgressBar } from '../ui';
import { formatNumber, formatRelativeTime } from '../../utils/format';
import { getStageStatusLabel } from '../../utils/workflow';

export function OperatorDashboard() {
  const { db, user, setActiveSection } = useERP();

  const myStages = useMemo(() => {
    if (!user) return [];
    return db.workOrders.flatMap((wo) => {
      const linkedSo = db.salesOrders.find((s) => s.id === wo.salesOrderId);
      return wo.stages
        .filter((st) => st.assignedOperator.toLowerCase() === user.name.toLowerCase())
        .map((st) => ({ wo, st, linkedSo }));
    });
  }, [db.workOrders, db.salesOrders, user]);

  const stats = useMemo(() => {
    const pendingCount = myStages.filter((x) => x.st.status !== 'completed').length;
    const totalProduced = myStages.reduce((s, x) => s + x.st.producedQty, 0);
    const totalDefects = myStages.reduce((s, x) => s + x.st.rejectedQty + x.st.wastageQty, 0);
    return { pendingCount, totalProduced, totalDefects };
  }, [myStages]);

  return (
    <div className="space-y-5 anim-rise">
      {/* Simplified Operator Terminal Header */}
      <div className="rounded-2xl bg-[#17191B] border border-[#2FB463]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-panel">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-[#2FB463] text-white flex items-center justify-center shrink-0 shadow-[0_6px_18px_-6px_rgba(47,180,99,0.85)]">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#2FB463]">
              Shop-Floor Terminal · {user?.employeeCode} · {user?.shift}
            </p>
            <h2 className="font-display text-xl font-bold text-[#F2F4F6] mt-0.5">
              {user?.name} &mdash; My Assigned Production Stages
            </h2>
          </div>
        </div>
        <Button
          variant="primary"
          size="lg"
          onClick={() => setActiveSection('production')}
        >
          Open Stage Entry
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* 3 Big Clear Operator Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricTile
          label="My Pending Stages"
          value={stats.pendingCount}
          sublabel="Assigned to your station"
          backdrop="pending"
          tone={stats.pendingCount > 0 ? 'amber' : 'green'}
        />
        <MetricTile
          label="My Produced Output"
          value={formatNumber(stats.totalProduced)}
          sublabel="Good units logged"
          backdrop="production"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Rejections + Wastage"
          value={formatNumber(stats.totalDefects)}
          sublabel="Reported across my stages"
          backdrop="rejection"
          tone={stats.totalDefects > 0 ? 'red' : 'green'}
          valueClassName={stats.totalDefects > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
      </div>

      {/* Large Touch-Friendly Assigned Stage Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {myStages.length === 0 ? (
          <Card className="lg:col-span-2 text-center py-12">
            <p className="text-sm font-semibold text-[#F2F4F6]">No stages assigned yet</p>
            <p className="text-xs text-[#86909C] mt-1">
              Ask the Production Manager to assign stages to {user?.name}.
            </p>
          </Card>
        ) : (
          myStages.map(({ wo, st, linkedSo }) => {
            const pct = Math.min(100, Math.round((st.producedQty / Math.max(1, st.inputQty || wo.targetQty)) * 100));
            const r = 24;
            const circ = 2 * Math.PI * r;
            const offset = circ - (pct / 100) * circ;
            const ringColor = st.status === 'on_hold' ? '#E0181B' : '#2FB463';
            return (
              <Card
                key={st.id}
                accent={st.status === 'on_hold' ? 'red' : st.status === 'completed' ? 'green' : 'none'}
                className="flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductBadgeIcon product={wo.productName} />
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-[#2FB463] font-bold">
                          {wo.workOrderNumber} · Stage {st.sequence}
                        </p>
                        <h3 className="font-display font-bold text-base text-[#F2F4F6] truncate">
                          {st.name}
                        </h3>
                        <p className="text-xs text-[#86909C] truncate">
                          {wo.productName} · {linkedSo?.customerName ?? wo.salesOrderNumber}
                        </p>
                      </div>
                    </div>

                    {/* Unique Circular Progress Dial per Operator Stage */}
                    <div className="relative h-14 w-14 shrink-0">
                      <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
                        <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(128,128,128,0.22)" strokeWidth="6" />
                        <circle
                          cx="30"
                          cy="30"
                          r={r}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                          className="transition-all duration-700"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-[#F2F4F6]">
                        {pct}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex justify-end">
                    <Badge
                      tone={
                        st.status === 'completed'
                          ? 'green'
                          : st.status === 'on_hold'
                            ? 'red'
                            : st.status === 'in_progress'
                              ? 'steel'
                              : 'amber'
                      }
                      dot
                    >
                      {getStageStatusLabel(st.status)}
                    </Badge>
                  </div>

                  {/* Clear Quantities Grid */}
                  <div className="grid grid-cols-5 gap-2 mt-4 text-center">
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] py-2 px-1">
                      <p className="text-[9px] font-mono uppercase text-[#86909C]">Input</p>
                      <p className="font-mono text-xs font-bold text-[#F2F4F6] mt-0.5">{formatNumber(st.inputQty)}</p>
                    </div>
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] py-2 px-1">
                      <p className="text-[9px] font-mono uppercase text-[#86909C]">Good</p>
                      <p className="font-mono text-xs font-bold text-[#2FB463] mt-0.5">{formatNumber(st.producedQty)}</p>
                    </div>
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] py-2 px-1">
                      <p className="text-[9px] font-mono uppercase text-[#86909C]">Reject</p>
                      <p className="font-mono text-xs font-bold text-[#FF5A5D] mt-0.5">{formatNumber(st.rejectedQty)}</p>
                    </div>
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] py-2 px-1">
                      <p className="text-[9px] font-mono uppercase text-[#86909C]">Waste</p>
                      <p className="font-mono text-xs font-bold text-[#E59D2C] mt-0.5">{formatNumber(st.wastageQty)}</p>
                    </div>
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] py-2 px-1">
                      <p className="text-[9px] font-mono uppercase text-[#86909C]">Pending</p>
                      <p className="font-mono text-xs font-bold text-[#F2F4F6] mt-0.5">{formatNumber(st.pendingQty)}</p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <ProgressBar
                      value={pct}
                      max={100}
                      tone={st.status === 'on_hold' ? 'red' : 'green'}
                      height="sm"
                      showLabel
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#24282E]">
                  <span className="text-[11px] font-mono text-[#86909C] inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {st.updatedAt ? formatRelativeTime(st.updatedAt) : st.machine}
                  </span>
                  <Button
                    variant={st.status === 'completed' ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => setActiveSection('production')}
                  >
                    {st.status === 'completed' ? 'View Entry' : 'Update Stage'}
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
