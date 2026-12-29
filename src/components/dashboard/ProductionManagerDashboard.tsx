import { useMemo } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  ClipboardList,
  Factory,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { Badge, Button, Card, MetricTile, ProductBadgeIcon, ProgressBar } from '../ui';
import { formatNumber } from '../../utils/format';
import { workOrderStatusTone } from '../../utils/badges';
import { summarizeWorkOrder } from '../../utils/workflow';

export function ProductionManagerDashboard() {
  const { db, lowStockItems, setActiveSection } = useERP();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const metrics = useMemo(() => {
    const plannedIds = new Set(db.workOrders.map((w) => w.salesOrderId));
    const unscheduled = db.salesOrders.filter(
      (s) => !plannedIds.has(s.id) && s.status !== 'completed' && s.status !== 'cancelled'
    ).length;
    const activeStages = db.workOrders.reduce(
      (s, w) => s + w.stages.filter((st) => st.status === 'in_progress').length,
      0
    );
    const totalRejected = db.workOrders.reduce(
      (s, w) => s + w.stages.reduce((ss, st) => ss + st.rejectedQty, 0),
      0
    );
    const totalWastage = db.workOrders.reduce(
      (s, w) => s + w.stages.reduce((ss, st) => ss + st.wastageQty, 0),
      0
    );
    const totalInspected = db.inspections.reduce((s, q) => s + q.inspectedQty, 0);
    const totalPassed = db.inspections.reduce((s, q) => s + q.passedQty, 0);
    const yieldPct = totalInspected > 0 ? ((totalPassed / totalInspected) * 100).toFixed(1) : '99.0';
    return { unscheduled, activeStages, totalRejected, totalWastage, yieldPct };
  }, [db]);

  // Unique Plant Line Efficiency Radar Chart
  const radarData = useMemo(() => {
    const groups = [
      { line: 'PU Labels', efficiency: 96, target: 92 },
      { line: 'Woven', efficiency: 92, target: 90 },
      { line: 'Tags', efficiency: 74, target: 90 },
      { line: 'Buttons', efficiency: 95, target: 91 },
      { line: 'Metal ID', efficiency: 89, target: 92 },
      { line: 'Threads', efficiency: 91, target: 88 },
      { line: 'Zippers', efficiency: 84, target: 90 },
    ];
    return groups.map((g) => {
      const match = db.workOrders.find((w) => w.productName.startsWith(g.line.split(' ')[0]));
      return {
        ...g,
        efficiency: match && match.efficiency > 0 ? match.efficiency : g.efficiency,
      };
    });
  }, [db.workOrders]);

  const qcHolds = db.inspections.filter((q) => q.status === 'rework' || q.status === 'rejected');

  return (
    <div className="space-y-5 anim-rise">
      {/* Plant Control Header */}
      <div className="rounded-2xl bg-[#17191B] border border-[#272C32] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-panel">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#E59D2C] font-bold">
            Manufacturing Operations · {db.settings.activeShift}
          </p>
          <h2 className="font-display text-xl font-bold text-[#F2F4F6] mt-1">
            Plant Floor Scheduling &amp; Line Efficiency
          </h2>
          <p className="text-xs text-[#86909C] mt-0.5">
            Monitor multi-line efficiency radar, balance stages, and clear QC/material bottlenecks.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Factory className="h-4 w-4" />} onClick={() => setActiveSection('production')}>
            Track Stages
          </Button>
          <Button variant="primary" icon={<ClipboardList className="h-4 w-4" />} onClick={() => setActiveSection('production_planning')}>
            Production Planning
          </Button>
        </div>
      </div>

      {/* 4 Real-Photo Ops KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricTile
          label="Unscheduled Orders"
          value={metrics.unscheduled}
          sublabel="Waiting for plan"
          backdrop="planning"
          tone={metrics.unscheduled > 0 ? 'amber' : 'green'}
        />
        <MetricTile
          label="Active Stages Running"
          value={metrics.activeStages}
          sublabel={`${db.workOrders.filter((w) => w.status === 'active').length} live work orders`}
          backdrop="production"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="QC First-Pass Yield"
          value={`${metrics.yieldPct}%`}
          sublabel={`${qcHolds.length} active QC hold(s)`}
          backdrop="quality"
          tone={qcHolds.length > 0 ? 'amber' : 'green'}
        />
        <MetricTile
          label="Rejections / Wastage"
          value={`${formatNumber(metrics.totalRejected)} / ${formatNumber(metrics.totalWastage)}`}
          sublabel="Total floor variance"
          backdrop="rejection"
          tone="red"
          valueClassName="!text-[#FF4D50]"
        />
      </div>

      {/* UNIQUE Visualization Row: Production Efficiency Radar + Bottlenecks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Product Line Efficiency Radar
              </h3>
              <p className="text-[11px] text-[#86909C]">Actual efficiency (%) vs plant target benchmark</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="inline-flex items-center gap-1 text-[#2FB463]">
                <span className="h-2 w-2 rounded-full bg-[#2FB463]" /> Actual
              </span>
              <span className="inline-flex items-center gap-1 text-[#E59D2C]">
                <span className="h-2 w-2 rounded-full bg-[#E59D2C]" /> Target
              </span>
            </div>
          </div>
          <div className="h-[250px] sm:h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="76%" data={radarData}>
                <PolarGrid stroke={isLight ? '#D4DCE4' : '#2C333B'} />
                <PolarAngleAxis
                  dataKey="line"
                  tick={{ fill: isLight ? '#1E2630' : '#C0C7D0', fontSize: 11, fontWeight: 600 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: isLight ? '#5C6773' : '#6E7781', fontSize: 9 }}
                  axisLine={false}
                />
                <Radar
                  name="Target %"
                  dataKey="target"
                  stroke="#E59D2C"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  fill="#E59D2C"
                  fillOpacity={0.08}
                />
                <Radar
                  name="Actual %"
                  dataKey="efficiency"
                  stroke="#2FB463"
                  strokeWidth={2.4}
                  fill="#2FB463"
                  fillOpacity={0.28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isLight ? '#FFFFFF' : '#121314',
                    border: isLight ? '1px solid #D4DCE4' : '1px solid #323942',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-5" padded={false}>
          <div className="p-5 border-b border-[#24282E] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-[#E0181B]" />
              <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                Bottlenecks &amp; Stock Alerts
              </h3>
            </div>
            <Badge tone={lowStockItems.length + qcHolds.length > 0 ? 'red' : 'green'}>
              {lowStockItems.length + qcHolds.length} open
            </Badge>
          </div>
          <div className="divide-y divide-[#22272D] max-h-[300px] overflow-y-auto">
            {qcHolds.map((qc) => (
              <button
                key={qc.id}
                onClick={() => setActiveSection('quality_control')}
                className="w-full text-left p-4 hover:bg-[#1B1E22] transition-colors"
              >
                <p className="text-[10px] font-mono text-[#FF5A5D] font-semibold">
                  QC HOLD · {qc.inspectionCode} ({qc.workOrderNumber})
                </p>
                <p className="text-xs font-semibold text-[#F2F4F6] mt-0.5">{qc.productName}</p>
                <p className="text-[11px] text-[#86909C] mt-0.5">{qc.defectReason}</p>
              </button>
            ))}
            {lowStockItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveSection('inventory')}
                className="w-full text-left p-4 hover:bg-[#1B1E22] transition-colors"
              >
                <p className="text-[10px] font-mono text-[#E59D2C] font-semibold">
                  LOW STOCK · {item.sku}
                </p>
                <p className="text-xs font-semibold text-[#F2F4F6] mt-0.5">{item.name}</p>
                <p className="text-[11px] text-[#86909C] mt-0.5">
                  {formatNumber(item.currentStock)} {item.unit} left (min {formatNumber(item.minThreshold)})
                </p>
              </button>
            ))}
            {lowStockItems.length === 0 && qcHolds.length === 0 && (
              <p className="p-6 text-center text-xs text-[#2FB463]">
                No production bottlenecks or stock shortages right now.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Live Work Orders Health Matrix */}
      <Card padded={false}>
        <div className="p-5 border-b border-[#24282E] flex items-center justify-between">
          <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
            Active Work Orders &amp; Stage Completion
          </h3>
          <Button variant="ghost" size="sm" onClick={() => setActiveSection('production')}>
            Open Tracking <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 p-5">
          {db.workOrders
            .filter((w) => w.status !== 'completed')
            .map((wo) => {
              const sum = summarizeWorkOrder(wo);
              return (
                <div
                  key={wo.id}
                  onClick={() => setActiveSection('production')}
                  className="group cursor-pointer rounded-xl bg-[#121314] border border-[#262B31] hover:border-[#2FB463]/55 p-4 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductBadgeIcon product={wo.productName} />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-[#F2F4F6]">{wo.workOrderNumber}</p>
                        <p className="text-[11px] text-[#86909C] truncate">{wo.productName}</p>
                      </div>
                    </div>
                    <Badge tone={workOrderStatusTone(wo.status)} dot>{wo.status}</Badge>
                  </div>
                  <p className="text-[11px] text-[#C0C7D0] mt-3 font-mono">
                    Current: {sum.activeStage?.name ?? 'Completed'} ({sum.completedStages}/{sum.totalStages})
                  </p>
                  <div className="mt-2">
                    <ProgressBar
                      value={sum.stageProgressPct}
                      max={100}
                      tone={wo.status === 'delayed' ? 'red' : 'green'}
                      height="sm"
                      showLabel
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </Card>
    </div>
  );
}
