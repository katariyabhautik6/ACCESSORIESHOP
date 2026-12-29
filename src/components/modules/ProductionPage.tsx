import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cog,
  Columns3,
  Edit3,
  Factory,
  History,
  Layers,
  MapPin,
  PanelLeft,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { PRODUCT_CATALOG, ProductType, QualityInspection, StageRecord, StageStatus, WorkOrder } from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ProductBadgeIcon,
  Textarea,
} from '../ui';
import {
  formatNumber,
  formatRelativeTime,
  formatShortDate,
} from '../../utils/format';
import { priorityTone, workOrderStatusTone } from '../../utils/badges';
import {
  getStageStatusLabel,
  summarizeWorkOrder,
  validateStageQuantities,
} from '../../utils/workflow';

type TrackingMode = 'console' | 'board';
type StatusTab = 'all' | 'active' | 'delayed' | 'paused' | 'completed';

function getUnitLabel(productName: string): string {
  return PRODUCT_CATALOG[productName as ProductType]?.unitLabel ?? 'pcs';
}

function getDueCountdown(dueDate: string, isDone: boolean): { text: string; tone: 'green' | 'amber' | 'red' } {
  if (isDone) return { text: 'Done', tone: 'green' };
  const diffDays = Math.ceil((new Date(`${dueDate}T23:59:59`).getTime() - Date.now()) / 86400000);
  if (diffDays < 0) return { text: `${Math.abs(diffDays)}d late`, tone: 'red' };
  if (diffDays === 0) return { text: 'Due today', tone: 'amber' };
  if (diffDays <= 2) return { text: `${diffDays}d left`, tone: 'amber' };
  return { text: `${diffDays}d left`, tone: 'green' };
}

function getFriendlyWoStatus(status: WorkOrder['status']): string {
  if (status === 'active') return 'Running';
  if (status === 'paused') return 'Queued';
  if (status === 'delayed') return 'Delayed';
  return 'Completed';
}

function getFriendlyStageStatus(status: StageStatus): string {
  if (status === 'in_progress') return 'Working Now';
  if (status === 'on_hold') return 'On Hold';
  if (status === 'completed') return 'Done';
  return 'Waiting';
}

function getBoardColumn(wo: WorkOrder, hasRework = false): 'waiting' | 'running' | 'attention' | 'done' {
  const sum = summarizeWorkOrder(wo);
  const hasHold = wo.stages.some((s) => s.status === 'on_hold');
  if (hasRework || wo.status === 'delayed' || hasHold) return 'attention';
  if (wo.status === 'completed' || sum.completedStages === sum.totalStages) return 'done';
  const started = wo.stages.some((s) => s.status !== 'pending' || s.producedQty > 0);
  if (!started || wo.status === 'paused') return 'waiting';
  return 'running';
}

export function ProductionPage() {
  const {
    db,
    user,
    globalSearch,
    updateWorkOrderStage,
    manageWorkOrderStages,
    updateInspectionStatus,
    setActiveSection,
  } = useERP();

  const isOperator = user?.role === 'production_operator';
  const canPlan = user?.role === 'admin' || user?.role === 'production_manager';
  const canUpdateStage =
    user?.role === 'admin' ||
    user?.role === 'production_manager' ||
    user?.role === 'production_operator';

  const [mode, setMode] = useState<TrackingMode>('console');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusTab>('all');
  const [selectedWoId, setSelectedWoId] = useState<string | null>(() => db.workOrders[0]?.id ?? null);
  const [showQtyTable, setShowQtyTable] = useState(false);

  // Full-page Update Step Editor
  const [editing, setEditing] = useState<{ wo: WorkOrder; stage: StageRecord; stageIdx: number } | null>(null);
  const [stageForm, setStageForm] = useState({
    inputQty: 0,
    producedQty: 0,
    rejectedQty: 0,
    wastageQty: 0,
    status: 'in_progress' as StageStatus,
    remarks: '',
  });
  const [submitError, setSubmitError] = useState('');

  // Full-page Order-to-Production History View
  const [historyWoId, setHistoryWoId] = useState<string | null>(null);

  const salesOrderById = useMemo(() => {
    const map = new Map<string, (typeof db.salesOrders)[number]>();
    db.salesOrders.forEach((so) => map.set(so.id, so));
    return map;
  }, [db.salesOrders]);

  // Live QC Rework lots grouped by Work Order Number
  const reworkByWo = useMemo(() => {
    const map = new Map<string, QualityInspection[]>();
    db.inspections
      .filter((q) => q.status === 'rework')
      .forEach((q) => {
        const list = map.get(q.workOrderNumber) ?? [];
        list.push(q);
        map.set(q.workOrderNumber, list);
      });
    return map;
  }, [db.inspections]);

  const totalReworkQty = useMemo(
    () =>
      db.inspections
        .filter((q) => q.status === 'rework')
        .reduce((sum, q) => sum + q.failedQty, 0),
    [db.inspections]
  );

  const totalReworkLots = useMemo(
    () => db.inspections.filter((q) => q.status === 'rework').length,
    [db.inspections]
  );

  const query = (search || globalSearch).trim().toLowerCase();

  const counts = useMemo(() => {
    const running = db.workOrders.filter((w) => w.status === 'active').length;
    const delayed = db.workOrders.filter((w) => w.status === 'delayed').length;
    const paused = db.workOrders.filter((w) => w.status === 'paused').length;
    const completed = db.workOrders.filter((w) => w.status === 'completed').length;
    const totalTarget = db.workOrders.reduce((sum, w) => sum + w.targetQty, 0);
    const totalReady = db.workOrders.reduce((sum, w) => sum + w.producedQty, 0);
    const totalIssues = db.workOrders.reduce((sum, w) => {
      const s = summarizeWorkOrder(w);
      return sum + s.totalRejected + s.totalWastage;
    }, 0);
    return { running, delayed, paused, completed, totalTarget, totalReady, totalIssues };
  }, [db.workOrders]);

  const filtered = useMemo(() => {
    return db.workOrders.filter((wo) => {
      const statusOk = statusFilter === 'all' || wo.status === statusFilter;
      const so = salesOrderById.get(wo.salesOrderId);
      const searchOk =
        !query ||
        wo.workOrderNumber.toLowerCase().includes(query) ||
        wo.salesOrderNumber.toLowerCase().includes(query) ||
        wo.productName.toLowerCase().includes(query) ||
        wo.operatorName.toLowerCase().includes(query) ||
        (so?.customerName ?? '').toLowerCase().includes(query) ||
        wo.stages.some(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            s.assignedOperator.toLowerCase().includes(query)
        );
      return statusOk && searchOk;
    });
  }, [db.workOrders, statusFilter, salesOrderById, query]);

  // Ensure selected order stays valid when filters change
  useEffect(() => {
    if (filtered.length === 0) return;
    if (!selectedWoId || !filtered.some((w) => w.id === selectedWoId)) {
      setSelectedWoId(filtered[0].id);
    }
  }, [filtered, selectedWoId]);

  const selectedWo = useMemo(
    () => filtered.find((w) => w.id === selectedWoId) ?? filtered[0] ?? null,
    [filtered, selectedWoId]
  );

  const openStageUpdate = (wo: WorkOrder, stage: StageRecord, stageIdx: number) => {
    const prevStage = stageIdx > 0 ? wo.stages[stageIdx - 1] : undefined;
    const suggestedInput =
      stage.inputQty > 0
        ? stage.inputQty
        : prevStage
          ? prevStage.producedQty
          : wo.targetQty;
    setEditing({ wo, stage, stageIdx });
    setStageForm({
      inputQty: suggestedInput,
      producedQty: stage.producedQty,
      rejectedQty: stage.rejectedQty,
      wastageQty: stage.wastageQty,
      status: stage.status === 'pending' ? 'in_progress' : stage.status,
      remarks: stage.remarks,
    });
    setSubmitError('');
  };

  // One-click quick actions inside the Live Console so Admin rarely needs a form
  const handleQuickStart = (wo: WorkOrder, stage: StageRecord, stageIdx: number) => {
    const prevStage = stageIdx > 0 ? wo.stages[stageIdx - 1] : undefined;
    const inputQty = stage.inputQty > 0 ? stage.inputQty : prevStage ? prevStage.producedQty : wo.targetQty;
    if (inputQty <= 0) {
      openStageUpdate(wo, stage, stageIdx);
      return;
    }
    updateWorkOrderStage(wo.id, stage.id, {
      inputQty,
      producedQty: stage.producedQty,
      rejectedQty: stage.rejectedQty,
      wastageQty: stage.wastageQty,
      status: 'in_progress',
      remarks: stage.remarks || 'Started from Tracking Console',
    });
  };

  const handleQuickComplete = (wo: WorkOrder, stage: StageRecord, stageIdx: number) => {
    const prevStage = stageIdx > 0 ? wo.stages[stageIdx - 1] : undefined;
    const maxInput = prevStage ? prevStage.producedQty : wo.targetQty;
    const inputQty = stage.inputQty > 0 ? Math.min(stage.inputQty, maxInput) : maxInput;
    if (inputQty <= 0) {
      openStageUpdate(wo, stage, stageIdx);
      return;
    }
    const producedQty = Math.max(0, inputQty - stage.rejectedQty - stage.wastageQty);
    updateWorkOrderStage(wo.id, stage.id, {
      inputQty,
      producedQty,
      rejectedQty: stage.rejectedQty,
      wastageQty: stage.wastageQty,
      status: 'completed',
      remarks: stage.remarks || 'Marked done from Tracking Console',
    });
  };

  const liveValidation = useMemo(() => {
    if (!editing) {
      return {
        valid: true,
        pendingQty: 0,
        maxAllowedInput: 0,
        prevStageName: undefined as string | undefined,
      };
    }
    const prevStage = editing.stageIdx > 0 ? editing.wo.stages[editing.stageIdx - 1] : undefined;
    const maxAllowedInput = prevStage ? prevStage.producedQty : editing.wo.targetQty;
    const res = validateStageQuantities(
      Number(stageForm.inputQty),
      Number(stageForm.producedQty),
      Number(stageForm.rejectedQty),
      Number(stageForm.wastageQty),
      maxAllowedInput,
      prevStage?.name
    );
    return { ...res, maxAllowedInput, prevStageName: prevStage?.name };
  }, [editing, stageForm]);

  const handleSaveStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!liveValidation.valid) {
      setSubmitError(liveValidation.error ?? 'Invalid quantity entries.');
      return;
    }
    const result = updateWorkOrderStage(editing.wo.id, editing.stage.id, {
      inputQty: Number(stageForm.inputQty),
      producedQty: Number(stageForm.producedQty),
      rejectedQty: Number(stageForm.rejectedQty),
      wastageQty: Number(stageForm.wastageQty),
      status: stageForm.status,
      remarks: stageForm.remarks,
    });
    if (!result.ok) {
      setSubmitError(result.error ?? 'Failed to save stage update.');
      return;
    }
    setEditing(null);
  };

  const historyWo = useMemo(
    () => db.workOrders.find((w) => w.id === historyWoId) ?? null,
    [db.workOrders, historyWoId]
  );

  const orderHistoryEvents = useMemo(() => {
    if (!historyWo) return [];
    const linkedSo = salesOrderById.get(historyWo.salesOrderId);
    const unitLabel = getUnitLabel(historyWo.productName);
    const events: Array<{
      id: string;
      timestamp: string;
      title: string;
      subtitle: string;
      detail?: string;
      tone: 'green' | 'red' | 'amber' | 'steel';
      metrics?: string;
    }> = [];

    if (linkedSo) {
      events.push({
        id: `so-created-${linkedSo.id}`,
        timestamp: `${linkedSo.orderDate}T09:00:00.000Z`,
        title: `Order Received · ${linkedSo.orderNumber}`,
        subtitle: `${linkedSo.customerName} · ${linkedSo.productName} (${formatNumber(linkedSo.quantity)} ${unitLabel})`,
        detail: linkedSo.specifications,
        tone: 'steel',
      });
    }

    if (historyWo.assignedAt) {
      events.push({
        id: `wo-assigned-${historyWo.id}`,
        timestamp: historyWo.assignedAt,
        title: `Production Plan Created · ${historyWo.workOrderNumber}`,
        subtitle: `By ${historyWo.assignedBy ?? 'Production Manager'} · ${historyWo.line} (${historyWo.stages.length} steps)`,
        tone: 'green',
      });
    }

    historyWo.stages.forEach((st) => {
      st.logs.forEach((log) => {
        events.push({
          id: log.id,
          timestamp: log.timestamp,
          title: `Step ${st.sequence}: ${st.name} — ${getFriendlyStageStatus(log.status)}`,
          subtitle: `Updated by ${log.operatorName}`,
          detail: log.remarks || undefined,
          metrics: `In ${formatNumber(log.inputQty)} · Ready ${formatNumber(log.producedQty)} · Rej ${formatNumber(log.rejectedQty)} · Waste ${formatNumber(log.wastageQty)} · Left ${formatNumber(log.pendingQty)}`,
          tone:
            log.status === 'on_hold'
              ? 'red'
              : log.status === 'completed'
                ? 'green'
                : 'amber',
        });
      });
    });

    return events.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [historyWo, salesOrderById]);

  const stageToneBadge = (status: StageStatus) =>
    status === 'completed'
      ? 'green'
      : status === 'in_progress'
        ? 'steel'
        : status === 'on_hold'
          ? 'red'
          : 'neutral';

  /* ==================== FULL PAGE 1: STEP UPDATE EDITOR ==================== */
  if (editing) {
    const { wo, stage, stageIdx } = editing;
    const so = salesOrderById.get(wo.salesOrderId);
    const unitLabel = getUnitLabel(wo.productName);
    const inputSafe = Math.max(1, Number(stageForm.inputQty) || 0);
    const goodPct = Math.min(100, Math.round((Number(stageForm.producedQty) / inputSafe) * 100));
    const rejPct = Math.min(100, Math.round((Number(stageForm.rejectedQty) / inputSafe) * 100));
    const wastePct = Math.min(100, Math.round((Number(stageForm.wastageQty) / inputSafe) * 100));
    const pendPct = Math.max(0, 100 - goodPct - rejPct - wastePct);

    const statusOptions: Array<{ value: StageStatus; label: string; hint: string; icon: React.ReactNode }> = [
      { value: 'pending', label: 'Waiting', hint: 'Not started yet', icon: <Clock className="h-4 w-4" /> },
      { value: 'in_progress', label: 'Working Now', hint: 'Work in progress', icon: <Play className="h-4 w-4" /> },
      { value: 'on_hold', label: 'On Hold', hint: 'Stopped / issue', icon: <Pause className="h-4 w-4" /> },
      { value: 'completed', label: 'Done', hint: 'Step completed', icon: <CheckCircle2 className="h-4 w-4" /> },
    ];

    return (
      <div className="space-y-5 anim-rise">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setEditing(null)}
            >
              Back
            </Button>
            <div className="flex items-center gap-3">
              <ProductBadgeIcon product={wo.productName} />
              <div>
                <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                  Update Step {stage.sequence}: {stage.name}
                </h2>
                <p className="text-xs text-[#86909C]">
                  {so?.customerName ?? wo.productName} · <span className="font-mono text-[#2FB463] font-semibold">{wo.workOrderNumber}</span> · {stage.assignedOperator} ({stage.machine})
                </p>
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Sparkles className="h-3.5 w-3.5 text-[#2FB463]" />}
            onClick={() => {
              const target = liveValidation.maxAllowedInput;
              setStageForm((prev) => ({
                ...prev,
                inputQty: target,
                producedQty: target,
                rejectedQty: 0,
                wastageQty: 0,
                status: 'completed',
              }));
              setSubmitError('');
            }}
          >
            Mark All Good &amp; Done
          </Button>
        </div>

        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            {wo.stages.map((st, idx) => {
              const isCurrent = idx === stageIdx;
              const isDone = st.status === 'completed';
              return (
                <React.Fragment key={st.id}>
                  <button
                    type="button"
                    onClick={() => openStageUpdate(wo, st, idx)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isCurrent
                        ? 'bg-[#2FB463] border-[#2FB463] text-white font-semibold'
                        : isDone
                          ? 'bg-[#2FB463]/14 border-[#2FB463]/40 text-[#2FB463]'
                          : 'bg-[#121314] border-[#272C32] text-[#86909C] hover:text-[#F2F4F6]'
                    }`}
                  >
                    {isDone ? <Check className="h-3 w-3" /> : <span className="font-mono text-[10px]">{idx + 1}.</span>}
                    {st.name}
                  </button>
                  {idx < wo.stages.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-[#86909C]/60 hidden sm:inline" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </Card>

        <form onSubmit={handleSaveStage} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-5">
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#F2F4F6]">1. Enter Quantities</h3>
                  <p className="text-xs text-[#86909C] mt-0.5">
                    {liveValidation.prevStageName
                      ? `From "${liveValidation.prevStageName}" — max allowed:`
                      : 'Sales Order target cap:'}{' '}
                    <strong className="font-mono text-[#2FB463]">
                      {formatNumber(liveValidation.maxAllowedInput)} {unitLabel}
                    </strong>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStageForm((prev) => ({ ...prev, inputQty: liveValidation.maxAllowedInput }));
                    setSubmitError('');
                  }}
                >
                  Use Max ({formatNumber(liveValidation.maxAllowedInput)})
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <Input
                  label={`Input (${unitLabel})`}
                  type="number"
                  min={0}
                  value={stageForm.inputQty}
                  onChange={(e) => {
                    setStageForm({ ...stageForm, inputQty: Number(e.target.value) });
                    setSubmitError('');
                  }}
                />
                <Input
                  label="Good / Ready"
                  type="number"
                  min={0}
                  value={stageForm.producedQty}
                  onChange={(e) => {
                    setStageForm({ ...stageForm, producedQty: Number(e.target.value) });
                    setSubmitError('');
                  }}
                />
                <Input
                  label="Rejected"
                  type="number"
                  min={0}
                  value={stageForm.rejectedQty}
                  onChange={(e) => {
                    setStageForm({ ...stageForm, rejectedQty: Number(e.target.value) });
                    setSubmitError('');
                  }}
                />
                <Input
                  label="Wastage"
                  type="number"
                  min={0}
                  value={stageForm.wastageQty}
                  onChange={(e) => {
                    setStageForm({ ...stageForm, wastageQty: Number(e.target.value) });
                    setSubmitError('');
                  }}
                />
              </div>

              {(!liveValidation.valid || submitError) && (
                <div className="rounded-xl bg-[#E0181B]/12 border border-[#E0181B]/45 px-4 py-3 text-xs text-[#FF6B6D] flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError || liveValidation.error}</span>
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="font-display font-bold text-sm text-[#F2F4F6]">2. Step Status</h3>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {statusOptions.map((opt) => {
                  const active = stageForm.status === opt.value;
                  const activeCls =
                    opt.value === 'on_hold'
                      ? 'bg-[#E0181B]/14 border-[#E0181B] text-[#FF5A5D]'
                      : opt.value === 'completed'
                        ? 'bg-[#2FB463]/14 border-[#2FB463] text-[#2FB463]'
                        : opt.value === 'in_progress'
                          ? 'bg-[#3B82F6]/14 border-[#3B82F6] text-[#3B82F6]'
                          : 'bg-[#24282E] border-[#86909C] text-[#F2F4F6]';
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStageForm({ ...stageForm, status: opt.value })}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        active
                          ? activeCls
                          : 'bg-[#121314] border-[#262B31] text-[#86909C] hover:text-[#F2F4F6]'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-xs">
                        {opt.icon}
                        <span>{opt.label}</span>
                      </div>
                      <p className="text-[10px] opacity-80 mt-1">{opt.hint}</p>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-3">
              <h3 className="font-display font-bold text-sm text-[#F2F4F6]">3. Note / Reason (Optional)</h3>
              <Textarea
                value={stageForm.remarks}
                onChange={(e) => setStageForm({ ...stageForm, remarks: e.target.value })}
                placeholder="Write machine notes, defect reason, or handover update..."
              />
            </Card>
          </div>

          <Card className="xl:col-span-4 xl:sticky xl:top-24 space-y-4">
            <div>
              <h3 className="font-display font-bold text-sm text-[#F2F4F6]">Live Summary</h3>
            </div>

            <div
              className={`rounded-xl border p-4 text-center ${
                liveValidation.valid
                  ? 'bg-[#2FB463]/[0.08] border-[#2FB463]/35'
                  : 'bg-[#E0181B]/[0.1] border-[#E0181B]/45'
              }`}
            >
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Still Left (Pending)</p>
              <p
                className={`font-display text-3xl font-bold tabular-nums mt-1 ${
                  liveValidation.valid ? 'text-[#2FB463]' : 'text-[#FF5A5D]'
                }`}
              >
                {formatNumber(liveValidation.pendingQty)}
              </p>
              <p className="text-[11px] text-[#86909C] mt-0.5">{unitLabel} left in this step</p>
            </div>

            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-[#24282E] overflow-hidden flex">
                {goodPct > 0 && <div className="bg-[#2FB463] h-full transition-all" style={{ width: `${goodPct}%` }} />}
                {rejPct > 0 && <div className="bg-[#E0181B] h-full transition-all" style={{ width: `${rejPct}%` }} />}
                {wastePct > 0 && <div className="bg-[#E59D2C] h-full transition-all" style={{ width: `${wastePct}%` }} />}
                {pendPct > 0 && <div className="bg-[#343C46] h-full transition-all" style={{ width: `${pendPct}%` }} />}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <span className="flex items-center justify-between text-[#86909C]">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#2FB463]" />Good</span>
                  <strong className="font-mono text-[#F2F4F6]">{formatNumber(stageForm.producedQty)}</strong>
                </span>
                <span className="flex items-center justify-between text-[#86909C]">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E0181B]" />Rejected</span>
                  <strong className="font-mono text-[#FF5A5D]">{formatNumber(stageForm.rejectedQty)}</strong>
                </span>
                <span className="flex items-center justify-between text-[#86909C]">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E59D2C]" />Wastage</span>
                  <strong className="font-mono text-[#F3BA59]">{formatNumber(stageForm.wastageQty)}</strong>
                </span>
                <span className="flex items-center justify-between text-[#86909C]">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#6E7781]" />Left</span>
                  <strong className="font-mono text-[#F2F4F6]">{formatNumber(liveValidation.pendingQty)}</strong>
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#24282E] space-y-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={!liveValidation.valid}
                icon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save Update
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </Card>
        </form>
      </div>
    );
  }

  /* ==================== FULL PAGE 2: ORDER HISTORY ==================== */
  if (historyWo) {
    const linkedSo = salesOrderById.get(historyWo.salesOrderId);
    const sum = summarizeWorkOrder(historyWo);
    const unitLabel = getUnitLabel(historyWo.productName);

    return (
      <div className="space-y-5 anim-rise">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setHistoryWoId(null)}>
              Back
            </Button>
            <div className="flex items-center gap-3">
              <ProductBadgeIcon product={historyWo.productName} />
              <div>
                <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                  Full History · {historyWo.workOrderNumber}
                </h2>
                <p className="text-xs text-[#86909C]">
                  {linkedSo?.customerName ?? historyWo.productName} · {historyWo.salesOrderNumber} · {historyWo.line}
                </p>
              </div>
            </div>
          </div>
          <Badge tone={workOrderStatusTone(historyWo.status)} dot>
            {getFriendlyWoStatus(historyWo.status)}
          </Badge>
        </div>

        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="p-4">
            <p className="text-[11px] text-[#86909C]">Order Target</p>
            <p className="font-display text-2xl font-bold text-[#F2F4F6] mt-1 tabular-nums">
              {formatNumber(historyWo.targetQty)} <span className="text-xs font-normal text-[#86909C]">{unitLabel}</span>
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] text-[#86909C]">Final Ready</p>
            <p className="font-display text-2xl font-bold text-[#2FB463] mt-1 tabular-nums">
              {formatNumber(historyWo.producedQty)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] text-[#86909C]">Total Rejected</p>
            <p className="font-display text-2xl font-bold text-[#FF5A5D] mt-1 tabular-nums">
              {formatNumber(sum.totalRejected)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] text-[#86909C]">Total Wastage</p>
            <p className="font-display text-2xl font-bold text-[#F3BA59] mt-1 tabular-nums">
              {formatNumber(sum.totalWastage)}
            </p>
          </Card>
        </div>

        <Card className="space-y-4">
          <h3 className="font-display font-bold text-sm text-[#F2F4F6]">
            Activity Timeline ({orderHistoryEvents.length})
          </h3>
          {orderHistoryEvents.length === 0 ? (
            <EmptyState icon={<History className="h-6 w-6" />} title="No updates yet" description="Events will appear as steps move forward." />
          ) : (
            <div className="space-y-3">
              {orderHistoryEvents.map((ev) => {
                const dotColor =
                  ev.tone === 'green'
                    ? 'bg-[#2FB463]'
                    : ev.tone === 'red'
                      ? 'bg-[#E0181B]'
                      : ev.tone === 'amber'
                        ? 'bg-[#E59D2C]'
                        : 'bg-[#3B82F6]';
                return (
                  <div key={ev.id} className="flex items-start gap-3.5 rounded-xl bg-[#121314] border border-[#262B31] p-4">
                    <span className={`h-3 w-3 rounded-full mt-1 shrink-0 ${dotColor}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#F2F4F6]">{ev.title}</p>
                        <span className="font-mono text-[11px] text-[#86909C]">
                          {new Date(ev.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-[#86909C] mt-0.5">{ev.subtitle}</p>
                      {ev.metrics && (
                        <p className="font-mono text-[11px] text-[#2FB463] mt-2 px-2.5 py-1 rounded-lg bg-[#2FB463]/10 border border-[#2FB463]/25 inline-block">
                          {ev.metrics}
                        </p>
                      )}
                      {ev.detail && <p className="text-xs text-[#F2F4F6] mt-2 italic">"{ev.detail}"</p>}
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

  /* ==================== UNIQUE TRACKING CONSOLE & KANBAN BOARD ==================== */
  const boardColumns: Array<{
    key: 'waiting' | 'running' | 'attention' | 'done';
    title: string;
    subtitle: string;
    dotCls: string;
    accentCls: string;
    items: WorkOrder[];
  }> = [
    {
      key: 'waiting',
      title: 'Waiting to Start',
      subtitle: 'Ready for Step 1',
      dotCls: 'bg-[#86909C]',
      accentCls: 'border-[#343C46]',
      items: filtered.filter((w) => getBoardColumn(w, reworkByWo.has(w.workOrderNumber)) === 'waiting'),
    },
    {
      key: 'running',
      title: 'In Progress',
      subtitle: 'Moving on floor',
      dotCls: 'bg-[#3B82F6]',
      accentCls: 'border-[#3B82F6]/45',
      items: filtered.filter((w) => getBoardColumn(w, reworkByWo.has(w.workOrderNumber)) === 'running'),
    },
    {
      key: 'attention',
      title: 'Needs Attention',
      subtitle: 'Rework, delayed or hold',
      dotCls: 'bg-[#E0181B]',
      accentCls: 'border-[#E0181B]/45',
      items: filtered.filter((w) => getBoardColumn(w, reworkByWo.has(w.workOrderNumber)) === 'attention'),
    },
    {
      key: 'done',
      title: 'Completed',
      subtitle: 'Ready for billing/QC',
      dotCls: 'bg-[#2FB463]',
      accentCls: 'border-[#2FB463]/45',
      items: filtered.filter((w) => getBoardColumn(w, reworkByWo.has(w.workOrderNumber)) === 'done'),
    },
  ];

  return (
    <div className="space-y-4 anim-rise">
      {/* Compact Live Floor Command Strip (NO duplicate photo KPI cards!) */}
      <div className="rounded-2xl bg-[#17191B] border border-[#272C32] shadow-panel p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Inline Live Pulse Metrics */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <div className="inline-flex items-center gap-2 font-semibold text-[#F2F4F6]">
            <span className="h-2 w-2 rounded-full bg-[#2FB463] animate-pulse" />
            <span>{counts.running} Running</span>
          </div>
          <span className="text-[#272C32] hidden sm:inline">|</span>
          <div className="inline-flex items-center gap-1.5 text-[#FF5A5D] font-semibold">
            <span className="h-2 w-2 rounded-full bg-[#E0181B]" />
            <span>{counts.delayed} Delayed</span>
          </div>
          {totalReworkLots > 0 && (
            <>
              <span className="text-[#272C32] hidden sm:inline">|</span>
              <button
                type="button"
                onClick={() => {
                  const firstWoNum = Array.from(reworkByWo.keys())[0];
                  const match = db.workOrders.find((w) => w.workOrderNumber === firstWoNum);
                  if (match) {
                    setStatusFilter('all');
                    setSelectedWoId(match.id);
                    setMode('console');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E59D2C]/16 border border-[#E59D2C]/45 text-[#F3BA59] font-semibold hover:bg-[#E59D2C]/25 transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                <span>
                  {formatNumber(totalReworkQty)} Rework ({totalReworkLots} lot{totalReworkLots > 1 ? 's' : ''})
                </span>
              </button>
            </>
          )}
          <span className="text-[#272C32] hidden sm:inline">|</span>
          <div className="inline-flex items-center gap-1.5 text-[#86909C]">
            <strong className="font-mono text-[#2FB463]">{formatNumber(counts.totalReady)}</strong>
            <span>/ {formatNumber(counts.totalTarget)} ready</span>
          </div>
          <span className="text-[#272C32] hidden sm:inline">|</span>
          <div className="inline-flex items-center gap-1.5 text-[#86909C]">
            <span>Issues:</span>
            <strong className={`font-mono ${counts.totalIssues > 0 ? 'text-[#FF5A5D]' : 'text-[#2FB463]'}`}>
              {formatNumber(counts.totalIssues)}
            </strong>
          </div>
        </div>

        {/* Right: Search + Mode Switcher + Planning shortcut */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-64">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find order, customer, worker..."
              leftIcon={<Search className="h-3.5 w-3.5 text-[#2FB463]" />}
            />
          </div>

          <div className="inline-flex p-0.5 rounded-xl bg-[#121314] border border-[#262B31]">
            <button
              type="button"
              onClick={() => setMode('console')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'console'
                  ? 'bg-[#2FB463] text-white'
                  : 'text-[#86909C] hover:text-[#F2F4F6]'
              }`}
            >
              <PanelLeft className="h-3.5 w-3.5" />
              Live Console
            </button>
            <button
              type="button"
              onClick={() => setMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'board'
                  ? 'bg-[#2FB463] text-white'
                  : 'text-[#86909C] hover:text-[#F2F4F6]'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Status Board
            </button>
          </div>

          {canPlan && (
            <Button
              variant="outline"
              size="sm"
              icon={<Layers className="h-3.5 w-3.5 text-[#2FB463]" />}
              onClick={() => setActiveSection('production_planning')}
            >
              Planning
            </Button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Factory className="h-6 w-6" />}
            title="No orders match"
            description="Try a different search keyword or reset the status filter."
            action={
              (statusFilter !== 'all' || search.trim() !== '') ? (
                <Button variant="secondary" size="sm" onClick={() => { setStatusFilter('all'); setSearch(''); }}>
                  Reset Filters
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : mode === 'board' ? (
        /* ==================== MODE B: 4-COLUMN LIVE STATUS KANBAN BOARD ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {boardColumns.map((col) => (
            <div
              key={col.key}
              className={`rounded-2xl bg-[#17191B] border ${col.accentCls} overflow-hidden flex flex-col`}
            >
              <div className="px-4 py-3 border-b border-[#24282E] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${col.dotCls}`} />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-xs text-[#F2F4F6] truncate">{col.title}</h3>
                    <p className="text-[10px] text-[#86909C] truncate">{col.subtitle}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#121314] border border-[#262B31] text-[#F2F4F6]">
                  {col.items.length}
                </span>
              </div>

              <div className="p-3 space-y-2.5 min-h-[160px]">
                {col.items.length === 0 ? (
                  <p className="text-[11px] text-[#86909C] text-center py-8">No orders here</p>
                ) : (
                  col.items.map((wo) => {
                    const so = salesOrderById.get(wo.salesOrderId);
                    const sum = summarizeWorkOrder(wo);
                    const due = getDueCountdown(wo.dueDate, col.key === 'done');
                    const unitLabel = getUnitLabel(wo.productName);
                    const woReworkQty = (reworkByWo.get(wo.workOrderNumber) ?? []).reduce(
                      (s, q) => s + q.failedQty,
                      0
                    );
                    return (
                      <button
                        key={wo.id}
                        type="button"
                        onClick={() => {
                          setSelectedWoId(wo.id);
                          setMode('console');
                        }}
                        className="w-full text-left rounded-xl bg-[#121314] border border-[#262B31] hover:border-[#2FB463]/60 p-3.5 space-y-2.5 transition-all group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ProductBadgeIcon product={wo.productName} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#F2F4F6] group-hover:text-[#2FB463] transition-colors truncate">
                                {so?.customerName ?? wo.productName}
                              </p>
                              <p className="font-mono text-[10px] text-[#86909C]">
                                {wo.workOrderNumber} · {wo.productName}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#2FB463] shrink-0">
                            {sum.stageProgressPct}%
                          </span>
                        </div>

                        {woReworkQty > 0 && (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#E59D2C]/16 border border-[#E59D2C]/45 text-[10px] font-mono font-bold text-[#F3BA59]">
                            <RotateCcw className="h-2.5 w-2.5" />
                            Rework: {formatNumber(woReworkQty)} {unitLabel}
                          </div>
                        )}

                        <div className="h-1.5 w-full rounded-full bg-[#24282E] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${col.key === 'attention' ? 'bg-[#E0181B]' : 'bg-[#2FB463]'}`}
                            style={{ width: `${Math.min(100, sum.stageProgressPct)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-[#86909C] truncate">
                            {sum.activeStage ? `Step ${sum.activeStage.sequence}: ${sum.activeStage.name}` : 'All done'}
                          </span>
                          <span
                            className={`font-mono font-semibold shrink-0 ${
                              due.tone === 'red' ? 'text-[#FF5A5D]' : due.tone === 'amber' ? 'text-[#F3BA59]' : 'text-[#86909C]'
                            }`}
                          >
                            {due.text}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-[#86909C] pt-1.5 border-t border-[#23272D]">
                          <span>{formatNumber(wo.producedQty)} / {formatNumber(wo.targetQty)} {unitLabel}</span>
                          <span className="text-[#2FB463] font-semibold">Inspect →</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ==================== MODE A: SPLIT MASTER-DETAIL LIVE FLOOR CONSOLE ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: Sticky Compact Order Queue (zero dead empty space while scrolling!) */}
          <Card
            padded={false}
            className="lg:col-span-4 xl:col-span-4 flex flex-col overflow-hidden lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-110px)]"
          >
            <div className="p-3 border-b border-[#24282E] flex flex-wrap gap-1.5 shrink-0">
              {([
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Running' },
                { key: 'delayed', label: 'Delayed' },
                { key: 'completed', label: 'Done' },
              ] as const).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      active
                        ? tab.key === 'delayed'
                          ? 'bg-[#E0181B] text-white'
                          : 'bg-[#2FB463] text-white'
                        : 'bg-[#121314] text-[#86909C] hover:text-[#F2F4F6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-[#23272D] flex-1 overflow-y-auto max-h-[520px] lg:max-h-none">
              {filtered.map((wo) => {
                const so = salesOrderById.get(wo.salesOrderId);
                const sum = summarizeWorkOrder(wo);
                const isSelected = selectedWo?.id === wo.id;
                const isDelayed = wo.status === 'delayed';
                const isDone = wo.status === 'completed';
                const due = getDueCountdown(wo.dueDate, isDone);
                const woReworkQty = (reworkByWo.get(wo.workOrderNumber) ?? []).reduce(
                  (s, q) => s + q.failedQty,
                  0
                );

                return (
                  <button
                    key={wo.id}
                    type="button"
                    onClick={() => {
                      setSelectedWoId(wo.id);
                      setShowQtyTable(false);
                    }}
                    className={`w-full text-left p-3.5 transition-all relative ${
                      isSelected
                        ? 'bg-[#2FB463]/[0.1]'
                        : 'hover:bg-[#1B1E22]'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2FB463]" />
                    )}
                    <div className="flex items-center gap-3">
                      <ProductBadgeIcon product={wo.productName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#F2F4F6] truncate inline-flex items-center gap-1.5 min-w-0">
                            {!isDone && !isDelayed && wo.stages.some((s) => s.status === 'in_progress') && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6] animate-pulse shrink-0" />
                            )}
                            <span className="truncate">{so?.customerName ?? wo.productName}</span>
                          </p>
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${
                              isDelayed ? 'text-[#FF5A5D]' : 'text-[#2FB463]'
                            }`}
                          >
                            {sum.stageProgressPct}%
                          </span>
                        </div>
                        <p className="text-[11px] text-[#86909C] truncate mt-0.5">
                          <span className="font-mono font-semibold text-[#2FB463]">{wo.workOrderNumber}</span>
                          {' · '}
                          {sum.activeStage ? `Step ${sum.activeStage.sequence}: ${sum.activeStage.name}` : 'Done'}
                        </p>
                        {woReworkQty > 0 && (
                          <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E59D2C]/16 border border-[#E59D2C]/45 text-[10px] font-mono font-bold text-[#F3BA59]">
                            <RotateCcw className="h-2.5 w-2.5" />
                            {formatNumber(woReworkQty)} rework back
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-[#24282E] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isDelayed ? 'bg-[#E0181B]' : 'bg-[#2FB463]'
                          }`}
                          style={{ width: `${Math.min(100, sum.stageProgressPct)}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold shrink-0 ${
                          due.tone === 'red' ? 'text-[#FF5A5D]' : due.tone === 'amber' ? 'text-[#F3BA59]' : 'text-[#86909C]'
                        }`}
                      >
                        {due.text}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-3.5 py-2.5 border-t border-[#24282E] bg-[#141618] flex items-center justify-between text-[11px] font-mono text-[#86909C] shrink-0">
              <span>{filtered.length} order{filtered.length === 1 ? '' : 's'} shown</span>
              <span className="text-[#2FB463] font-semibold">
                {counts.running} running
              </span>
            </div>
          </Card>

          {/* RIGHT: Live Selected Order Inspector (Vertical Spine Stepper) */}
          {selectedWo && (() => {
            const linkedOrder = salesOrderById.get(selectedWo.salesOrderId);
            const sum = summarizeWorkOrder(selectedWo);
            const unitLabel = getUnitLabel(selectedWo.productName);
            const isDelayed = selectedWo.status === 'delayed';
            const isDone = selectedWo.status === 'completed';
            const hasSyncGap = isDone && sum.completedStages < sum.totalStages;
            const leftQty = Math.max(0, selectedWo.targetQty - selectedWo.producedQty);
            const due = getDueCountdown(selectedWo.dueDate, isDone);

            return (
              <Card
                accent={isDelayed ? 'red' : isDone ? 'green' : 'none'}
                className="lg:col-span-8 xl:col-span-8 space-y-5"
              >
                {/* Header with LIVE Telemetry Ring */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#24282E]">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <ProductBadgeIcon product={selectedWo.productName} size="lg" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display font-bold text-lg text-[#F2F4F6] truncate">
                          {linkedOrder?.customerName ?? selectedWo.productName}
                        </h2>
                        <Badge tone={workOrderStatusTone(selectedWo.status)} dot>
                          {hasSyncGap ? 'Marked Done' : getFriendlyWoStatus(selectedWo.status)}
                        </Badge>
                        <Badge tone={priorityTone(selectedWo.priority)}>{selectedWo.priority}</Badge>
                        {!isDone && !isDelayed && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#2FB463]/14 border border-[#2FB463]/35 text-[10px] font-mono font-bold text-[#2FB463]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#2FB463] animate-pulse" />
                            LIVE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#86909C] mt-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#2FB463]">{selectedWo.workOrderNumber}</span>
                        <span>·</span>
                        <span className="font-mono">{selectedWo.salesOrderNumber}</span>
                        <span>·</span>
                        <span className="font-medium text-[#F2F4F6]">{selectedWo.productName}</span>
                        <span>·</span>
                        <span>{selectedWo.shift}</span>
                        <span>·</span>
                        <span>{selectedWo.line}</span>
                      </p>
                      <p className="text-[11px] text-[#86909C] mt-1">
                        Delivery: <strong className="text-[#F2F4F6]">{formatShortDate(selectedWo.dueDate)}</strong> ({due.text})
                        {linkedOrder?.specifications ? ` · ${linkedOrder.specifications}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {/* Animated SVG Completion Dial */}
                    <div className="relative h-12 w-12 shrink-0">
                      <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90">
                        <circle
                          cx="24"
                          cy="24"
                          r="19"
                          fill="none"
                          stroke="rgba(128,128,128,0.2)"
                          strokeWidth="4.5"
                        />
                        <circle
                          cx="24"
                          cy="24"
                          r="19"
                          fill="none"
                          stroke={isDelayed ? '#E0181B' : '#2FB463'}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 19}
                          strokeDashoffset={2 * Math.PI * 19 * (1 - sum.stageProgressPct / 100)}
                          className="transition-all duration-700 ease-out"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold text-[#F2F4F6]">
                        {sum.stageProgressPct}%
                      </span>
                    </div>

                    {sum.completedStages === sum.totalStages && canPlan && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setActiveSection('quality_control')}
                      >
                        Go to QC
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<History className="h-3.5 w-3.5" />}
                      onClick={() => setHistoryWoId(selectedWo.id)}
                    >
                      History
                    </Button>
                  </div>
                </div>

                {/* SHOWSTOPPER: LIVE ANIMATED FACTORY CONVEYOR TRACK */}
                {(() => {
                  const activeIdxRaw = selectedWo.stages.findIndex(
                    (s) => s.status === 'in_progress' || s.status === 'on_hold'
                  );
                  const pendingIdxRaw = selectedWo.stages.findIndex((s) => s.status === 'pending');
                  const currentIdx =
                    activeIdxRaw >= 0
                      ? activeIdxRaw
                      : pendingIdxRaw >= 0
                        ? pendingIdxRaw
                        : selectedWo.stages.length - 1;
                  const currentStage = selectedWo.stages[currentIdx];
                  const allComplete = sum.completedStages === sum.totalStages;

                  return (
                    <div className="rounded-2xl bg-[#121314] border border-[#262B31] p-4 sm:p-5 space-y-4 overflow-hidden relative">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <MapPin className={`h-4 w-4 shrink-0 ${allComplete ? 'text-[#2FB463]' : isDelayed ? 'text-[#FF5A5D]' : 'text-[#3B82F6]'}`} />
                          <p className="text-xs sm:text-sm font-semibold text-[#F2F4F6] truncate">
                            {allComplete ? (
                              <>Completed! Ready at <span className="text-[#2FB463]">Final Dispatch</span></>
                            ) : currentStage?.status === 'on_hold' ? (
                              <>Paused at <span className="text-[#FF5A5D]">Step {currentStage.sequence}: {currentStage.name}</span></>
                            ) : currentStage?.status === 'in_progress' ? (
                              <>Running at <span className="text-[#3B82F6]">Step {currentStage.sequence}: {currentStage.name}</span></>
                            ) : (
                              <>Waiting at <span className="text-[#2FB463]">Step {currentStage?.sequence}: {currentStage?.name}</span></>
                            )}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-[#86909C] shrink-0">
                          Station {Math.min(sum.completedStages + 1, sum.totalStages)} of {sum.totalStages}
                        </span>
                      </div>

                      {/* Animated Horizontal Conveyor Rail */}
                      <div className="overflow-x-auto pb-1 scroll-smooth">
                        <div className="min-w-[460px] flex items-start justify-between relative pt-6">
                          {selectedWo.stages.map((st, idx) => {
                            const isDoneSt = st.status === 'completed';
                            const isRunSt = st.status === 'in_progress';
                            const isHoldSt = st.status === 'on_hold';
                            const isHere = !allComplete && idx === currentIdx;
                            const isLast = idx === selectedWo.stages.length - 1;
                            const prevDoneRail = isDoneSt;
                            const activeRail =
                              !allComplete &&
                              idx < currentIdx &&
                              selectedWo.stages[idx + 1]?.status === 'in_progress';

                            return (
                              <div key={st.id} className="flex-1 flex flex-col items-center relative">
                                {/* Floating "NOW" Beacon */}
                                {isHere && (
                                  <span
                                    className={`now-beacon absolute -top-6 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider shadow-lg whitespace-nowrap ${
                                      isHoldSt
                                        ? 'bg-[#E0181B] text-white'
                                        : isRunSt
                                          ? 'bg-[#3B82F6] text-white'
                                          : 'bg-[#2FB463] text-white'
                                    }`}
                                  >
                                    {isHoldSt ? 'HOLD' : isRunSt ? 'LIVE NOW' : 'NEXT'}
                                  </span>
                                )}

                                {/* Connecting Conveyor Rail to Next Station */}
                                {!isLast && (
                                  <div className="absolute top-[19px] left-[calc(50%+18px)] right-[calc(-50%+18px)] h-[4px] rounded-full bg-[#24282E] overflow-hidden">
                                    {activeRail ? (
                                      <div className="relative h-full w-full flow-conveyor-x">
                                        <span className="live-packet-dot" />
                                      </div>
                                    ) : prevDoneRail ? (
                                      <div className="h-full w-full flow-conveyor-green-x" />
                                    ) : null}
                                  </div>
                                )}

                                {/* Station Node */}
                                <button
                                  type="button"
                                  onClick={() => canUpdateStage && openStageUpdate(selectedWo, st, idx)}
                                  title={`${st.name} · ${st.assignedOperator} (${st.machine})`}
                                  className={`relative z-10 h-10 w-10 rounded-full border-2 flex items-center justify-center transition-transform duration-200 hover:scale-110 ${
                                    isDoneSt
                                      ? 'bg-[#2FB463] border-[#2FB463] text-white shadow-[0_0_16px_-2px_rgba(47,180,99,0.75)]'
                                      : isHoldSt
                                        ? 'bg-[#E0181B] border-[#E0181B] text-white live-radar-red'
                                        : isRunSt
                                          ? 'bg-[#3B82F6] border-[#3B82F6] text-white live-radar-blue'
                                          : isHere
                                            ? 'bg-[#17191B] border-[#2FB463] text-[#2FB463]'
                                            : 'bg-[#17191B] border-[#343C46] text-[#86909C]'
                                  }`}
                                >
                                  {isDoneSt ? (
                                    <Check className="h-4 w-4 stroke-[2.5]" />
                                  ) : isHoldSt ? (
                                    <AlertTriangle className="h-4 w-4" />
                                  ) : isRunSt ? (
                                    <Cog className="h-4 w-4 gear-spin-slow" />
                                  ) : (
                                    <span className="font-mono text-xs font-bold">{st.sequence}</span>
                                  )}
                                </button>

                                {/* Clean 2-Line Station Label (zero ugly "..." clipping) */}
                                <p
                                  className={`mt-2 text-[11px] font-semibold text-center leading-snug px-1 max-w-[116px] ${
                                    isDoneSt
                                      ? 'text-[#2FB463]'
                                      : isRunSt
                                        ? 'text-[#3B82F6]'
                                        : isHoldSt
                                          ? 'text-[#FF5A5D]'
                                          : 'text-[#86909C]'
                                  }`}
                                >
                                  {st.name}
                                </p>
                                <p className="text-[10px] font-mono text-[#86909C] mt-0.5">
                                  {isDoneSt
                                    ? formatNumber(st.producedQty)
                                    : isRunSt || isHoldSt
                                      ? `${formatNumber(st.producedQty)}/${formatNumber(st.inputQty)}`
                                      : '—'}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <p className="sm:hidden text-center text-[10px] font-mono text-[#86909C] -mt-2">
                        ← Swipe stations →
                      </p>
                    </div>
                  );
                })()}

                {/* Sleek Single-Row 4-Metric Strip (clean 2x2 borders on mobile, 4x1 on tablet+) */}
                <div className="rounded-xl bg-[#121314] border border-[#262B31] grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
                  <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b sm:border-b-0 border-r border-[#24282E]">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Target</p>
                    <p className="font-display text-base sm:text-lg font-bold text-[#F2F4F6] mt-0.5 tabular-nums">
                      {formatNumber(selectedWo.targetQty)}{' '}
                      <span className="text-[10px] font-normal text-[#86909C]">{unitLabel}</span>
                    </p>
                  </div>
                  <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b sm:border-b-0 sm:border-r border-[#24282E] bg-[#2FB463]/[0.05]">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#2FB463]">Ready Now</p>
                    <p className="font-display text-base sm:text-lg font-bold text-[#2FB463] mt-0.5 tabular-nums">
                      {formatNumber(selectedWo.producedQty)}{' '}
                      <span className="text-[10px] font-mono font-semibold opacity-80">{sum.stageProgressPct}%</span>
                    </p>
                  </div>
                  <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-r border-[#24282E]">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Still Left</p>
                    <p className="font-display text-base sm:text-lg font-bold text-[#F2F4F6] mt-0.5 tabular-nums">
                      {formatNumber(leftQty)}{' '}
                      <span className="text-[10px] font-mono font-normal text-[#86909C]">
                        {sum.completedStages}/{sum.totalStages} steps
                      </span>
                    </p>
                  </div>
                  <div className="px-3 py-2.5 sm:px-4 sm:py-3">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Issues</p>
                    <p
                      className={`font-display text-base sm:text-lg font-bold mt-0.5 tabular-nums ${
                        sum.totalRejected + sum.totalWastage > 0 ? 'text-[#FF5A5D]' : 'text-[#86909C]'
                      }`}
                    >
                      {formatNumber(sum.totalRejected + sum.totalWastage)}{' '}
                      <span className="text-[10px] font-mono font-normal text-[#86909C]">
                        {formatNumber(sum.totalRejected)}r · {formatNumber(sum.totalWastage)}w
                      </span>
                    </p>
                  </div>
                </div>

                {/* Compact Sync Notice with 1-Click Fix */}
                {hasSyncGap && (
                  <div className="rounded-xl bg-[#E59D2C]/10 border border-[#E59D2C]/35 px-3.5 py-2.5 text-xs text-[#F3BA59] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Order <strong>Completed</strong> hai par steps {sum.completedStages}/{sum.totalStages} done hain.
                      </span>
                    </div>
                    {canUpdateStage && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="!h-7 !text-[11px] !border-[#E59D2C]/50 !text-[#F3BA59] shrink-0"
                        onClick={() => {
                          const nowIso = new Date().toISOString();
                          let runningQty = selectedWo.targetQty;
                          const nextStages: StageRecord[] = selectedWo.stages.map((st) => {
                            const inp = st.inputQty > 0 ? st.inputQty : runningQty;
                            const prod =
                              st.status === 'completed'
                                ? st.producedQty
                                : Math.max(0, inp - st.rejectedQty - st.wastageQty);
                            runningQty = prod;
                            if (st.status === 'completed') return st;
                            return {
                              ...st,
                              inputQty: inp,
                              producedQty: prod,
                              pendingQty: 0,
                              status: 'completed',
                              startedAt: st.startedAt ?? nowIso,
                              updatedAt: nowIso,
                              completedAt: nowIso,
                              remarks: st.remarks || 'Synced with Completed Sales Order',
                              logs: [
                                {
                                  id: `sync-${Date.now()}-${st.sequence}`,
                                  timestamp: nowIso,
                                  operatorName: user?.name ?? st.assignedOperator,
                                  actorRole: user?.role ?? 'admin',
                                  inputQty: inp,
                                  producedQty: prod,
                                  rejectedQty: st.rejectedQty,
                                  wastageQty: st.wastageQty,
                                  pendingQty: 0,
                                  status: 'completed',
                                  remarks: st.remarks || 'Synced with Completed Sales Order',
                                },
                                ...st.logs,
                              ],
                            };
                          });
                          manageWorkOrderStages(selectedWo.id, nextStages);
                        }}
                      >
                        Sync All Steps
                      </Button>
                    )}
                  </div>
                )}

                {/* QC Rework Returned to Floor Banner */}
                {(() => {
                  const reworkLots = reworkByWo.get(selectedWo.workOrderNumber) ?? [];
                  if (reworkLots.length === 0) return null;
                  const totalRework = reworkLots.reduce((s, q) => s + q.failedQty, 0);
                  return (
                    <div className="rounded-xl bg-[#E59D2C]/[0.10] border border-[#E59D2C]/45 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-8 w-8 rounded-lg bg-[#E59D2C]/20 text-[#F3BA59] flex items-center justify-center shrink-0">
                            <RotateCcw className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="font-display font-bold text-sm text-[#F2F4F6]">
                              Returned for Rework ·{' '}
                              <span className="font-mono text-[#F3BA59]">
                                {formatNumber(totalRework)} {unitLabel}
                              </span>
                            </p>
                            <p className="text-[11px] text-[#86909C]">
                              Sent back from QC to fix before dispatch.
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveSection('quality_control')}
                        >
                          Open QC
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <div className="space-y-2">
                        {reworkLots.map((qc) => (
                          <div
                            key={qc.id}
                            className="rounded-lg bg-[#121314] border border-[#262B31] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F2F4F6]">
                                <span className="font-mono text-[#F3BA59]">{qc.inspectionCode}</span>
                                {' · '}
                                <span className="font-mono text-[#FF5A5D]">
                                  {formatNumber(qc.failedQty)} {unitLabel} to rework
                                </span>
                                {qc.wastageQty ? (
                                  <span className="font-mono text-[#86909C] text-[11px]">
                                    {' '}· {formatNumber(qc.wastageQty)} waste
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-[11px] text-[#86909C] mt-0.5 truncate">
                                Issue: {qc.defectReason}
                                {qc.remarks ? ` — "${qc.remarks}"` : ''}
                              </p>
                            </div>
                            {canPlan && (
                              <Button
                                variant="primary"
                                size="sm"
                                className="shrink-0"
                                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                onClick={() =>
                                  updateInspectionStatus(
                                    qc.id,
                                    'passed',
                                    'Rework completed on production floor & approved.'
                                  )
                                }
                              >
                                Rework Done
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* UNIQUE VERTICAL STEP-BY-STEP TRACKING SPINE */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-sm text-[#F2F4F6]">
                      Step-by-Step Progress
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowQtyTable((p) => !p)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#86909C] hover:text-[#2FB463] transition-colors"
                    >
                      {showQtyTable ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      {showQtyTable ? 'Hide Qty Table' : 'Show Qty Table'}
                    </button>
                  </div>

                  <div className="relative pl-1">
                    {selectedWo.stages.map((st, idx) => {
                      const isDoneSt = st.status === 'completed';
                      const isRunSt = st.status === 'in_progress';
                      const isHoldSt = st.status === 'on_hold';
                      const isLast = idx === selectedWo.stages.length - 1;
                      const prevDone = idx === 0 || selectedWo.stages[idx - 1].producedQty > 0;
                      const canEditThisStage =
                        canUpdateStage &&
                        (!isOperator ||
                          (Boolean(user) && st.assignedOperator.toLowerCase() === user!.name.toLowerCase()));

                      const stepPct =
                        st.inputQty > 0
                          ? Math.min(100, Math.round((st.producedQty / st.inputQty) * 100))
                          : isDoneSt
                            ? 100
                            : 0;

                      const dotCls = isDoneSt
                        ? 'bg-[#2FB463] border-[#2FB463] text-white'
                        : isHoldSt
                          ? 'bg-[#E0181B] border-[#E0181B] text-white live-radar-red'
                          : isRunSt
                            ? 'bg-[#3B82F6] border-[#3B82F6] text-white live-radar-blue'
                            : 'bg-[#121314] border-[#343C46] text-[#86909C]';

                      const spineCls = isDoneSt
                        ? 'bg-[#2FB463]'
                        : isRunSt
                          ? 'flow-conveyor-y'
                          : 'bg-[#262B31]';

                      return (
                        <div key={st.id} className="relative flex gap-3.5 pb-4 last:pb-0">
                          {/* Spine Dot & Vertical Animated Connector */}
                          <div className="flex flex-col items-center shrink-0">
                            <span className={`relative h-8 w-8 rounded-full border-2 flex items-center justify-center text-xs font-bold z-10 transition-transform ${dotCls}`}>
                              {isDoneSt ? (
                                <Check className="h-4 w-4" />
                              ) : isHoldSt ? (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              ) : isRunSt ? (
                                <Cog className="h-4 w-4 gear-spin-slow" />
                              ) : (
                                st.sequence
                              )}
                            </span>
                            {!isLast && <div className={`w-[3px] flex-1 mt-1 rounded-full ${spineCls}`} />}
                          </div>

                          {/* Step Body */}
                          <div
                            className={`flex-1 rounded-xl border p-3.5 transition-all ${
                              isRunSt
                                ? 'bg-[#3B82F6]/[0.06] border-[#3B82F6]/40'
                                : isHoldSt
                                  ? 'bg-[#E0181B]/[0.07] border-[#E0181B]/40'
                                  : isDoneSt
                                    ? 'bg-[#2FB463]/[0.05] border-[#2FB463]/30'
                                    : 'bg-[#121314] border-[#262B31]'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-display font-bold text-sm text-[#F2F4F6]">
                                    {st.name}
                                  </p>
                                  <Badge tone={stageToneBadge(st.status)} dot>
                                    {getFriendlyStageStatus(st.status)}
                                  </Badge>
                                </div>
                                <p className="text-[11px] text-[#86909C] mt-0.5 flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1">
                                    <User className="h-3 w-3" /> {st.assignedOperator}
                                  </span>
                                  <span>·</span>
                                  <span className="font-mono">{st.machine}</span>
                                  {st.updatedAt && (
                                    <>
                                      <span>·</span>
                                      <span>{formatRelativeTime(st.updatedAt)}</span>
                                    </>
                                  )}
                                </p>
                              </div>

                              {/* Inline Quick Controls */}
                              {canEditThisStage && (
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  {!isDoneSt && !isRunSt && prevDone && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      icon={<Play className="h-3 w-3 text-[#2FB463]" />}
                                      onClick={() => handleQuickStart(selectedWo, st, idx)}
                                    >
                                      Start
                                    </Button>
                                  )}
                                  {!isDoneSt && prevDone && (
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      icon={<Check className="h-3.5 w-3.5" />}
                                      onClick={() => handleQuickComplete(selectedWo, st, idx)}
                                    >
                                      Mark Done
                                    </Button>
                                  )}
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={<Edit3 className="h-3 w-3" />}
                                    onClick={() => openStageUpdate(selectedWo, st, idx)}
                                  >
                                    Update
                                  </Button>
                                </div>
                              )}
                            </div>

                            {/* Simple Qty Progress Line */}
                            <div className="mt-3 flex flex-wrap items-center gap-3">
                              <div className="h-1.5 flex-1 min-w-[120px] rounded-full bg-[#24282E] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ${
                                    isHoldSt
                                      ? 'bg-[#E0181B]'
                                      : isDoneSt
                                        ? 'bg-[#2FB463]'
                                        : 'bg-[#3B82F6] bar-shimmer'
                                  }`}
                                  style={{ width: `${stepPct}%` }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                                <span className="text-[#86909C]">
                                  Ready: <strong className="text-[#2FB463]">{formatNumber(st.producedQty)}</strong>/{formatNumber(st.inputQty)}
                                </span>
                                {st.pendingQty > 0 && (
                                  <span className="text-[#F2F4F6]">
                                    Left: <strong>{formatNumber(st.pendingQty)}</strong>
                                  </span>
                                )}
                                {st.rejectedQty > 0 && (
                                  <span className="text-[#FF5A5D]">Rej: {formatNumber(st.rejectedQty)}</span>
                                )}
                                {st.wastageQty > 0 && (
                                  <span className="text-[#F3BA59]">Waste: {formatNumber(st.wastageQty)}</span>
                                )}
                              </div>
                            </div>

                            {st.remarks && (
                              <p className="text-[11px] text-[#86909C] italic mt-2 pt-2 border-t border-[#24282E]/70">
                                "{st.remarks}"
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Detailed Qty Table */}
                {showQtyTable && (
                  <div className="pt-3 border-t border-[#24282E] anim-rise overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px] rounded-xl overflow-hidden border border-[#262B31]">
                      <thead>
                        <tr className="bg-[#141618] border-b border-[#23272D] text-[10px] font-mono uppercase text-[#86909C]">
                          <th className="py-2 px-3">Step</th>
                          <th className="py-2 px-3 text-right">Input</th>
                          <th className="py-2 px-3 text-right">Ready</th>
                          <th className="py-2 px-3 text-right">Rejected</th>
                          <th className="py-2 px-3 text-right">Wastage</th>
                          <th className="py-2 px-3 text-right">Left</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#23272D] text-xs bg-[#121314]">
                        {selectedWo.stages.map((st) => (
                          <tr key={st.id}>
                            <td className="py-2 px-3 font-medium text-[#F2F4F6]">
                              {st.sequence}. {st.name}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-[#F2F4F6]">{formatNumber(st.inputQty)}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-[#2FB463]">{formatNumber(st.producedQty)}</td>
                            <td className="py-2 px-3 text-right font-mono text-[#FF5A5D]">{formatNumber(st.rejectedQty)}</td>
                            <td className="py-2 px-3 text-right font-mono text-[#F3BA59]">{formatNumber(st.wastageQty)}</td>
                            <td className="py-2 px-3 text-right font-mono text-[#86909C]">{formatNumber(st.pendingQty)}</td>
                            <td className="py-2 px-3">
                              <Badge tone={stageToneBadge(st.status)} dot>
                                {getStageStatusLabel(st.status)}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            );
          })()}
        </div>
      )}
    </div>
  );
}
