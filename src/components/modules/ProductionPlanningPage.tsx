import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  LayoutGrid,
  List,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  Trash2,
  User,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import {
  FLOOR_OPERATORS,
  Priority,
  PRODUCT_CATALOG,
  PRODUCT_TYPES,
  PRODUCT_WORKFLOWS,
  ProductType,
  SalesOrder,
  StageRecord,
  WorkOrder,
} from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MetricTile,
  ProductBadgeIcon,
  Select,
} from '../ui';
import { formatNumber, formatShortDate } from '../../utils/format';
import { priorityTone, workOrderStatusTone } from '../../utils/badges';
import { getStageStatusLabel, summarizeWorkOrder } from '../../utils/workflow';

interface EditableStageDraft {
  name: string;
  machine: string;
  assignedOperator: string;
}

type PlanView = 'active' | 'queue' | 'shifts';
type PlanLayout = 'cards' | 'table';
type PlanStatusFilter = 'all' | 'attention' | WorkOrder['status'];

function getDaysUntilDue(dueDate: string): number {
  return Math.ceil((new Date(`${dueDate}T23:59:59`).getTime() - Date.now()) / 86400000);
}

function isNeedsAttention(wo: WorkOrder): boolean {
  if (wo.status === 'completed') return false;
  if (wo.status === 'delayed') return true;
  return getDaysUntilDue(wo.dueDate) <= 2;
}

function getDueCountdown(dueDate: string, isDone: boolean): { text: string; tone: 'green' | 'amber' | 'red' } {
  if (isDone) return { text: 'Completed', tone: 'green' };
  const diffDays = getDaysUntilDue(dueDate);
  if (diffDays < 0) return { text: `${Math.abs(diffDays)}d overdue`, tone: 'red' };
  if (diffDays === 0) return { text: 'Due today', tone: 'amber' };
  if (diffDays <= 2) return { text: `Due in ${diffDays}d`, tone: 'amber' };
  return { text: `Due in ${diffDays}d`, tone: 'green' };
}

function getUnitLabel(productName: string): string {
  return PRODUCT_CATALOG[productName as ProductType]?.unitLabel ?? 'pcs';
}

export function ProductionPlanningPage() {
  const {
    db,
    user,
    setActiveSection,
    assignSalesOrderWithPlan,
    manageWorkOrderStages,
    toggleWorkOrderStatus,
  } = useERP();

  const [view, setView] = useState<PlanView>('active');
  const [layout, setLayout] = useState<PlanLayout>('cards');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<PlanStatusFilter>('all');
  const [expandedWoIds, setExpandedWoIds] = useState<Set<string>>(() => new Set());

  // Full-page editors (no cramped modals!)
  const [assignTarget, setAssignTarget] = useState<SalesOrder | null>(null);
  const [planForm, setPlanForm] = useState({
    line: '',
    machine: '',
    operatorName: FLOOR_OPERATORS[0],
    shift: 'Shift A' as WorkOrder['shift'],
    priority: 'medium' as Priority,
    dueDate: '',
    stages: [] as EditableStageDraft[],
  });

  const [manageWo, setManageWo] = useState<WorkOrder | null>(null);
  const [editStages, setEditStages] = useState<StageRecord[]>([]);

  const canManage = user?.role === 'admin' || user?.role === 'production_manager';

  const salesOrderById = useMemo(() => {
    const map = new Map<string, SalesOrder>();
    db.salesOrders.forEach((so) => map.set(so.id, so));
    return map;
  }, [db.salesOrders]);

  const plannedSalesOrderIds = useMemo(
    () => new Set(db.workOrders.map((w) => w.salesOrderId)),
    [db.workOrders]
  );

  const unscheduledOrders = useMemo(
    () =>
      db.salesOrders.filter(
        (so) =>
          !plannedSalesOrderIds.has(so.id) &&
          so.status !== 'completed' &&
          so.status !== 'cancelled'
      ),
    [db.salesOrders, plannedSalesOrderIds]
  );

  const toggleExpanded = (id: string) => {
    setExpandedWoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.workOrders.filter((wo) => {
      const so = salesOrderById.get(wo.salesOrderId);
      const prodOk = productFilter === 'all' || wo.productName === productFilter;
      const stOk =
        statusFilter === 'all'
          ? true
          : statusFilter === 'attention'
            ? isNeedsAttention(wo)
            : wo.status === statusFilter;
      const qOk =
        !q ||
        wo.workOrderNumber.toLowerCase().includes(q) ||
        wo.salesOrderNumber.toLowerCase().includes(q) ||
        wo.productName.toLowerCase().includes(q) ||
        (so?.customerName ?? '').toLowerCase().includes(q) ||
        wo.line.toLowerCase().includes(q) ||
        wo.machine.toLowerCase().includes(q);
      return prodOk && stOk && qOk;
    });
  }, [db.workOrders, salesOrderById, productFilter, statusFilter, search]);

  const totalStagesRunning = db.workOrders.reduce(
    (sum, w) => sum + w.stages.filter((s) => s.status === 'in_progress').length,
    0
  );
  const delayedCount = db.workOrders.filter((w) => w.status === 'delayed').length;
  const attentionCount = db.workOrders.filter(isNeedsAttention).length;
  const shiftCapacity = Math.max(1, Math.round((db.settings.dailyTargetUnits || 9000) / 3));

  const openAssignPage = (order: SalesOrder) => {
    const meta = PRODUCT_CATALOG[order.productName];
    const wf =
      PRODUCT_WORKFLOWS[order.productName as ProductType] ?? PRODUCT_WORKFLOWS['PU Labels'];
    setAssignTarget(order);
    setPlanForm({
      line: meta.defaultLine,
      machine: meta.defaultMachine,
      operatorName: FLOOR_OPERATORS[0],
      shift: db.settings.activeShift,
      priority: order.priority,
      dueDate: order.dueDate,
      stages: wf.map((s, idx) => ({
        name: s.name,
        machine: s.machine,
        assignedOperator:
          idx <= 1
            ? FLOOR_OPERATORS[0]
            : FLOOR_OPERATORS[(idx + 1) % FLOOR_OPERATORS.length],
      })),
    });
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || planForm.stages.length === 0) return;
    assignSalesOrderWithPlan(assignTarget.id, planForm);
    setAssignTarget(null);
    setView('active');
  };

  const openManagePage = (wo: WorkOrder) => {
    setManageWo(wo);
    setEditStages(wo.stages.map((s) => ({ ...s })));
  };

  const handleSaveManagedStages = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manageWo || editStages.length === 0) return;
    manageWorkOrderStages(manageWo.id, editStages);
    setManageWo(null);
  };

  const addDraftStage = () => {
    setPlanForm((prev) => ({
      ...prev,
      stages: [
        ...prev.stages,
        {
          name: 'Final Check',
          machine: prev.machine || 'STATION-01',
          assignedOperator: prev.operatorName,
        },
      ],
    }));
  };

  const addManagedStage = () => {
    if (!manageWo) return;
    const prevStage = editStages[editStages.length - 1];
    const inputQty = prevStage ? prevStage.producedQty : manageWo.targetQty;
    setEditStages((prev) => [
      ...prev,
      {
        id: `${manageWo.id}-stg-c-${Date.now()}`,
        sequence: prev.length + 1,
        name: 'Custom Step',
        machine: manageWo.machine,
        assignedOperator: manageWo.operatorName,
        status: 'pending',
        inputQty,
        producedQty: 0,
        rejectedQty: 0,
        wastageQty: 0,
        pendingQty: inputQty,
        remarks: '',
        logs: [],
      },
    ]);
  };

  /* ==================== FULL PAGE 1: ASSIGN ORDER PLAN ==================== */
  if (assignTarget) {
    const meta = PRODUCT_CATALOG[assignTarget.productName];
    return (
      <div className="space-y-5 anim-rise">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setAssignTarget(null)}>
              Back
            </Button>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                Plan Order · {assignTarget.orderNumber}
              </h2>
              <p className="text-xs text-[#86909C]">
                Choose shift, line, and who handles each step.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-5">
            <Card>
              <div className="flex items-center gap-3 mb-4">
                <ProductBadgeIcon product={assignTarget.productName} size="lg" />
                <div>
                  <p className="font-display font-bold text-base text-[#F2F4F6]">
                    {assignTarget.customerName}
                  </p>
                  <p className="text-xs text-[#86909C]">
                    {assignTarget.productName} · <strong className="font-mono text-[#2FB463]">{formatNumber(assignTarget.quantity)} {meta.unitLabel}</strong> · Due {formatShortDate(assignTarget.dueDate)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <Input label="Production Line" value={planForm.line} onChange={(e) => setPlanForm({ ...planForm, line: e.target.value })} />
                <Select label="Shift" value={planForm.shift} onChange={(e) => setPlanForm({ ...planForm, shift: e.target.value as WorkOrder['shift'] })}>
                  <option>Shift A</option>
                  <option>Shift B</option>
                  <option>Shift C</option>
                </Select>
                <Select label="Priority" value={planForm.priority} onChange={(e) => setPlanForm({ ...planForm, priority: e.target.value as Priority })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Urgent</option>
                </Select>
                <Input label="Target Delivery" type="date" value={planForm.dueDate} onChange={(e) => setPlanForm({ ...planForm, dueDate: e.target.value })} />
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                  Production Steps ({planForm.stages.length})
                </h3>
                <Button type="button" variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={addDraftStage}>
                  Add Step
                </Button>
              </div>
              <div className="space-y-2.5">
                {planForm.stages.map((st, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3.5 rounded-xl bg-[#121314] border border-[#262B31]">
                    <div className="sm:col-span-4">
                      <Input
                        label={`Step ${idx + 1} Name`}
                        value={st.name}
                        onChange={(e) =>
                          setPlanForm((prev) => ({
                            ...prev,
                            stages: prev.stages.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)),
                          }))
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        label="Machine"
                        value={st.machine}
                        onChange={(e) =>
                          setPlanForm((prev) => ({
                            ...prev,
                            stages: prev.stages.map((s, i) => (i === idx ? { ...s, machine: e.target.value } : s)),
                          }))
                        }
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <Select
                        label="Worker"
                        value={st.assignedOperator}
                        onChange={(e) =>
                          setPlanForm((prev) => ({
                            ...prev,
                            stages: prev.stages.map((s, i) => (i === idx ? { ...s, assignedOperator: e.target.value } : s)),
                          }))
                        }
                      >
                        {FLOOR_OPERATORS.map((op) => (
                          <option key={op}>{op}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={planForm.stages.length <= 1}
                        onClick={() => setPlanForm((prev) => ({ ...prev, stages: prev.stages.filter((_, i) => i !== idx) }))}
                        className="hover:text-[#FF5A5D]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="xl:col-span-4 xl:sticky xl:top-24 space-y-4">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">Plan Preview</h3>
            <div className="space-y-2.5">
              {planForm.stages.map((st, idx) => (
                <div key={idx} className="flex items-center gap-3 text-xs">
                  <span className="h-6 w-6 rounded-full bg-[#2FB463]/16 border border-[#2FB463]/40 text-[#2FB463] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F2F4F6] truncate">{st.name}</p>
                    <p className="text-[10px] text-[#86909C] truncate">{st.assignedOperator}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#24282E] space-y-2">
              <Button type="submit" variant="primary" size="lg" className="w-full">
                Start Production Plan
              </Button>
              <Button type="button" variant="outline" size="md" className="w-full" onClick={() => setAssignTarget(null)}>
                Cancel
              </Button>
            </div>
          </Card>
        </form>
      </div>
    );
  }

  /* ==================== FULL PAGE 2: EDIT WORKFLOW STEPS ==================== */
  if (manageWo) {
    const linkedSo = salesOrderById.get(manageWo.salesOrderId);
    return (
      <div className="space-y-5 anim-rise">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setManageWo(null)}>
              Back
            </Button>
            <div className="flex items-center gap-3">
              <ProductBadgeIcon product={manageWo.productName} />
              <div>
                <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                  Edit Steps · {manageWo.workOrderNumber}
                </h2>
                <p className="text-xs text-[#86909C]">
                  {linkedSo?.customerName ?? manageWo.salesOrderNumber} · {manageWo.productName}
                </p>
              </div>
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={addManagedStage}>
            Add Step
          </Button>
        </div>

        <form onSubmit={handleSaveManagedStages} className="space-y-3">
          {editStages.map((st, idx) => (
            <Card key={st.id} className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <Input
                    label={`Step ${idx + 1} · ${getStageStatusLabel(st.status)}`}
                    value={st.name}
                    onChange={(e) =>
                      setEditStages((prev) => prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Machine"
                    value={st.machine}
                    onChange={(e) =>
                      setEditStages((prev) => prev.map((s, i) => (i === idx ? { ...s, machine: e.target.value } : s)))
                    }
                  />
                </div>
                <div className="sm:col-span-4">
                  <Select
                    label="Assigned Worker"
                    value={st.assignedOperator}
                    onChange={(e) =>
                      setEditStages((prev) => prev.map((s, i) => (i === idx ? { ...s, assignedOperator: e.target.value } : s)))
                    }
                  >
                    {FLOOR_OPERATORS.map((op) => (
                      <option key={op}>{op}</option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={st.logs.length > 0 || editStages.length <= 1}
                    title={st.logs.length > 0 ? 'Cannot delete step with recorded work' : 'Remove step'}
                    onClick={() => setEditStages((prev) => prev.filter((_, i) => i !== idx))}
                    className="hover:text-[#FF5A5D]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setManageWo(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="lg">
              Save Workflow Changes
            </Button>
          </div>
        </form>
      </div>
    );
  }

  /* ==================== MAIN BOARD: SIMPLE, SMART & UNIQUE ==================== */
  return (
    <div className="space-y-5 anim-rise">
      {/* 4 Crisp Real-Photo KPI Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="Active Plans"
          value={db.workOrders.filter((w) => w.status !== 'completed').length}
          sublabel={`${db.workOrders.length} total scheduled`}
          backdrop="planning"
          tone="green"
        />
        <MetricTile
          label="Steps Running"
          value={totalStagesRunning}
          sublabel="Live on factory floor"
          backdrop="production"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="To Schedule"
          value={unscheduledOrders.length}
          sublabel={unscheduledOrders.length > 0 ? 'Orders waiting' : 'All orders planned'}
          backdrop="orders"
          tone={unscheduledOrders.length > 0 ? 'amber' : 'green'}
        />
        <MetricTile
          label="Delayed"
          value={delayedCount}
          sublabel="Needs priority push"
          backdrop="pending"
          tone={delayedCount > 0 ? 'red' : 'green'}
          valueClassName={delayedCount > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
      </div>

      {/* Smart Mode Switcher + Clean Search & Filter Bar */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 3 Clean View Tabs */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#121314] border border-[#262B31] gap-1 self-start">
            <button
              onClick={() => setView('active')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                view === 'active'
                  ? 'bg-[#2FB463] text-white shadow-[0_4px_12px_-4px_rgba(47,180,99,0.75)]'
                  : 'text-[#86909C] hover:text-[#F2F4F6]'
              }`}
            >
              All Plans ({db.workOrders.length})
            </button>
            <button
              onClick={() => setView('queue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                view === 'queue'
                  ? 'bg-[#2FB463] text-white shadow-[0_4px_12px_-4px_rgba(47,180,99,0.75)]'
                  : 'text-[#86909C] hover:text-[#F2F4F6]'
              }`}
            >
              Waiting Orders
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  unscheduledOrders.length > 0
                    ? 'bg-[#E59D2C] text-[#14110A]'
                    : 'bg-white/15 text-current'
                }`}
              >
                {unscheduledOrders.length}
              </span>
            </button>
            <button
              onClick={() => setView('shifts')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                view === 'shifts'
                  ? 'bg-[#2FB463] text-white shadow-[0_4px_12px_-4px_rgba(47,180,99,0.75)]'
                  : 'text-[#86909C] hover:text-[#F2F4F6]'
              }`}
            >
              By Shift
            </button>
          </div>

          {/* Search + Product Filter */}
          {view !== 'queue' && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-xl">
              <div className="flex-1">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search order, customer or product..."
                  leftIcon={<Search className="h-4 w-4 text-[#2FB463]" />}
                />
              </div>
              <div className="w-full sm:w-44">
                <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)}>
                  <option value="all">All Products</option>
                  {PRODUCT_TYPES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Clean Status Filter Chips + View Layout Toggle */}
        {view === 'active' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3.5 pt-3.5 border-t border-[#23272D]">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'attention', 'active', 'delayed', 'paused', 'completed'] as const).map((st) => {
                const active = statusFilter === st;
                const label =
                  st === 'all'
                    ? 'All'
                    : st === 'attention'
                      ? 'Needs Attention'
                      : st === 'active'
                        ? 'Running'
                        : st === 'paused'
                          ? 'Queued'
                          : st === 'delayed'
                            ? 'Delayed'
                            : 'Done';
                return (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                      active
                        ? st === 'attention'
                          ? 'bg-[#E0181B] border-[#E0181B] text-white'
                          : 'bg-[#2FB463] border-[#2FB463] text-white'
                        : 'bg-[#121314] border-[#272C32] text-[#86909C] hover:text-[#F2F4F6]'
                    }`}
                  >
                    {st === 'attention' && <AlertTriangle className="h-3 w-3" />}
                    {label}
                    {st === 'attention' && attentionCount > 0 && (
                      <span
                        className={`px-1.5 py-0 rounded-full text-[10px] font-mono font-bold ${
                          active
                            ? 'bg-white/25 text-white'
                            : 'bg-[#E0181B]/18 text-[#FF5A5D]'
                        }`}
                      >
                        {attentionCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-mono text-[#86909C]">
                {filteredPlans.length} of {db.workOrders.length} plans
              </span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#121314] border border-[#262B31]">
                <button
                  type="button"
                  onClick={() => setLayout('cards')}
                  title="Timeline Cards View"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    layout === 'cards'
                      ? 'bg-[#2FB463] text-white'
                      : 'text-[#86909C] hover:text-[#F2F4F6]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('table')}
                  title="Compact Table View"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    layout === 'table'
                      ? 'bg-[#2FB463] text-white'
                      : 'text-[#86909C] hover:text-[#F2F4F6]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Table
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* ==================== TAB 1: TIMELINE CARDS OR COMPACT TABLE ==================== */}
      {view === 'active' && (
        <div className="space-y-4">
          {filteredPlans.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Layers className="h-6 w-6" />}
                title="No matching plans"
                description="Try changing your search or status filter."
                action={
                  (statusFilter !== 'all' || productFilter !== 'all' || search.trim() !== '') ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setStatusFilter('all');
                        setProductFilter('all');
                        setSearch('');
                      }}
                    >
                      Reset Filters
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : layout === 'table' ? (
            <Card padded={false} className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-[#24282E] bg-[#141618] text-[10px] font-mono uppercase tracking-wider text-[#86909C]">
                      <th className="py-3 px-4 font-semibold">Work Order</th>
                      <th className="py-3 px-4 font-semibold">Customer &amp; Product</th>
                      <th className="py-3 px-4 font-semibold">Shift &amp; Line</th>
                      <th className="py-3 px-4 font-semibold">Current Step</th>
                      <th className="py-3 px-4 font-semibold">Progress</th>
                      <th className="py-3 px-4 font-semibold">Status &amp; Due</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#23272D]">
                    {filteredPlans.map((wo) => {
                      const so = salesOrderById.get(wo.salesOrderId);
                      const sum = summarizeWorkOrder(wo);
                      const isDone = wo.status === 'completed';
                      const due = getDueCountdown(wo.dueDate, isDone);
                      const unitLabel = getUnitLabel(wo.productName);
                      const barColor = wo.status === 'delayed' ? 'bg-[#E0181B]' : 'bg-[#2FB463]';

                      return (
                        <tr
                          key={wo.id}
                          className="hover:bg-[#1B1E22] transition-colors"
                        >
                          <td className="py-3.5 px-4 align-middle">
                            <p className="font-mono text-xs font-bold text-[#2FB463]">{wo.workOrderNumber}</p>
                            <p className="font-mono text-[10px] text-[#86909C] mt-0.5">{wo.salesOrderNumber}</p>
                          </td>
                          <td className="py-3.5 px-4 align-middle">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProductBadgeIcon product={wo.productName} size="sm" />
                              <div className="min-w-0">
                                <p className="font-semibold text-xs text-[#F2F4F6] truncate max-w-[200px]">
                                  {so?.customerName ?? wo.productName}
                                </p>
                                <p className="text-[11px] text-[#86909C] truncate">
                                  {wo.productName} · <span className="font-mono">{formatNumber(wo.targetQty)} {unitLabel}</span>
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-middle">
                            <p className="text-xs font-semibold text-[#F2F4F6]">{wo.shift}</p>
                            <p className="text-[11px] text-[#86909C] truncate max-w-[170px]">{wo.line}</p>
                          </td>
                          <td className="py-3.5 px-4 align-middle">
                            <p className="text-xs font-medium text-[#F2F4F6] truncate max-w-[160px]">
                              {sum.activeStage?.name ?? (isDone ? 'All Steps Done' : 'Pending Start')}
                            </p>
                            <p className="text-[10px] text-[#86909C] mt-0.5">
                              {sum.completedStages}/{wo.stages.length} steps complete
                            </p>
                          </td>
                          <td className="py-3.5 px-4 align-middle">
                            <div className="w-28 space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-mono">
                                <span className="text-[#86909C]">{formatNumber(wo.producedQty)}/{formatNumber(wo.targetQty)}</span>
                                <span className="font-bold text-[#F2F4F6]">{sum.stageProgressPct}%</span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[#24282E] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                  style={{ width: `${Math.min(100, sum.stageProgressPct)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-middle">
                            <div className="flex flex-col items-start gap-1">
                              <Badge tone={workOrderStatusTone(wo.status)} dot>
                                {wo.status === 'active' ? 'Running' : wo.status === 'paused' ? 'Queued' : wo.status}
                              </Badge>
                              <span
                                className={`text-[10px] font-mono font-semibold ${
                                  due.tone === 'red'
                                    ? 'text-[#FF5A5D]'
                                    : due.tone === 'amber'
                                      ? 'text-[#F3BA59]'
                                      : 'text-[#86909C]'
                                }`}
                              >
                                {due.text}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-middle text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canManage && !isDone && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={wo.status === 'paused' ? 'Resume Plan' : 'Pause Plan'}
                                  onClick={() => toggleWorkOrderStatus(wo.id, wo.status === 'paused' ? 'active' : 'paused')}
                                >
                                  {wo.status === 'paused' ? (
                                    <Play className="h-3.5 w-3.5 text-[#2FB463]" />
                                  ) : (
                                    <Pause className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                              )}
                              {canManage && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  icon={<Settings2 className="h-3.5 w-3.5" />}
                                  onClick={() => openManagePage(wo)}
                                >
                                  Edit
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setActiveSection('production')}
                              >
                                Track
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            filteredPlans.map((wo) => {
              const so = salesOrderById.get(wo.salesOrderId);
              const sum = summarizeWorkOrder(wo);
              const isDone = wo.status === 'completed';
              const due = getDueCountdown(wo.dueDate, isDone);
              const unitLabel = getUnitLabel(wo.productName);
              const expanded = expandedWoIds.has(wo.id);
              const r = 20;
              const circ = 2 * Math.PI * r;
              const offset = circ - (sum.stageProgressPct / 100) * circ;
              const ringColor = wo.status === 'delayed' ? '#E0181B' : '#2FB463';

              return (
                <Card
                  key={wo.id}
                  accent={wo.status === 'delayed' ? 'red' : isDone ? 'green' : 'none'}
                  className="space-y-5 hover:border-[#39424C] transition-all"
                >
                  {/* Card Top: Product Logo + Customer + Ring + Buttons */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ProductBadgeIcon product={wo.productName} size="lg" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-bold text-base text-[#F2F4F6] truncate">
                            {so?.customerName ?? wo.productName}
                          </h3>
                          <Badge tone={workOrderStatusTone(wo.status)} dot>
                            {wo.status === 'active' ? 'Running' : wo.status === 'paused' ? 'Queued' : wo.status}
                          </Badge>
                          <Badge tone={due.tone}>{due.text}</Badge>
                        </div>
                        <p className="text-xs text-[#86909C] mt-1 flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#2FB463]">{wo.workOrderNumber}</span>
                          <span>•</span>
                          <span className="font-medium text-[#F2F4F6]">{wo.productName}</span>
                          <span>•</span>
                          <span className="font-mono">{formatNumber(wo.targetQty)} {unitLabel}</span>
                          <span>•</span>
                          <span>{wo.shift}</span>
                          <span>•</span>
                          <span className="truncate">{wo.line}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {/* Circular Progress Ring */}
                      <div className="relative h-12 w-12 shrink-0 mr-1">
                        <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90">
                          <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(128,128,128,0.2)" strokeWidth="5" />
                          <circle
                            cx="24"
                            cy="24"
                            r={r}
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            className="transition-all duration-700"
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold text-[#F2F4F6]">
                          {sum.stageProgressPct}%
                        </span>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpanded(wo.id)}
                        icon={expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      >
                        Details
                      </Button>

                      {canManage && !isDone && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={wo.status === 'paused' ? 'Resume Plan' : 'Pause Plan'}
                          onClick={() => toggleWorkOrderStatus(wo.id, wo.status === 'paused' ? 'active' : 'paused')}
                        >
                          {wo.status === 'paused' ? (
                            <Play className="h-3.5 w-3.5 text-[#2FB463]" />
                          ) : (
                            <Pause className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      )}

                      {canManage && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Settings2 className="h-3.5 w-3.5" />}
                          onClick={() => openManagePage(wo)}
                        >
                          Edit Steps
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveSection('production')}
                      >
                        Track
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* UNIQUE Horizontal Connected Milestone Timeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-[#24282E]">
                    {wo.stages.map((st, idx) => {
                      const isDoneSt = st.status === 'completed';
                      const isRunSt = st.status === 'in_progress';
                      const isHoldSt = st.status === 'on_hold';

                      const dotCls = isDoneSt
                        ? 'bg-[#2FB463] text-white border-[#2FB463]'
                        : isHoldSt
                          ? 'bg-[#E0181B] text-white border-[#E0181B]'
                          : isRunSt
                            ? 'bg-[#3B82F6] text-white border-[#3B82F6] shadow-[0_0_12px_rgba(59,130,246,0.55)]'
                            : 'bg-[#121314] text-[#86909C] border-[#343C46]';

                      const lineCls = isDoneSt
                        ? 'bg-[#2FB463]'
                        : isRunSt
                          ? 'bg-[#3B82F6]/45'
                          : 'bg-[#2A3038]';

                      const stepTooltip = `${st.name} · ${st.machine}\nIn: ${formatNumber(st.inputQty)} | Done: ${formatNumber(st.producedQty)} | Pending: ${formatNumber(st.pendingQty)}`;

                      return (
                        <button
                          key={st.id}
                          type="button"
                          title={stepTooltip}
                          onClick={() => canManage && openManagePage(wo)}
                          className="group relative text-left flex flex-col gap-2 focus:outline-none"
                        >
                          {/* Dot + Connecting Line */}
                          <div className="flex items-center gap-2">
                            <span className={`h-7 w-7 rounded-full border-2 flex items-center justify-center text-[10px] font-bold shrink-0 transition-transform group-hover:scale-110 ${dotCls}`}>
                              {isDoneSt ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : isHoldSt ? (
                                <AlertTriangle className="h-3 w-3" />
                              ) : isRunSt ? (
                                <Clock className="h-3 w-3" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            {idx < wo.stages.length - 1 && (
                              <div className={`hidden lg:block h-[2.5px] flex-1 rounded-full ${lineCls}`} />
                            )}
                          </div>

                          {/* Clean Step Title + Short Worker Name + Qty Hint */}
                          <div className="pr-2">
                            <p className="text-xs font-semibold text-[#F2F4F6] group-hover:text-[#2FB463] transition-colors truncate">
                              {st.name}
                            </p>
                            <p className="text-[11px] text-[#86909C] flex items-center gap-1 mt-0.5 truncate">
                              <User className="h-3 w-3 shrink-0" />
                              {st.assignedOperator.split(' ')[0]}
                              {isRunSt && (
                                <span className="ml-1 text-[9px] font-mono font-bold text-[#3B82F6]">
                                  • Live
                                </span>
                              )}
                              {isHoldSt && (
                                <span className="ml-1 text-[9px] font-mono font-bold text-[#FF5A5D]">
                                  • Hold
                                </span>
                              )}
                              {isDoneSt && (
                                <span className="ml-1 text-[9px] font-mono font-bold text-[#2FB463]">
                                  • {formatNumber(st.producedQty)}
                                </span>
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Expandable Specs & Per-Stage Breakdown Drawer */}
                  {expanded && (
                    <div className="pt-4 border-t border-[#24282E] space-y-4 anim-rise">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-xl bg-[#121314] border border-[#262B31] p-3">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Schedule &amp; Machine</p>
                          <p className="text-xs font-semibold text-[#F2F4F6] mt-1">
                            {formatShortDate(wo.startDate)} → {formatShortDate(wo.dueDate)}
                          </p>
                          <p className="text-[11px] text-[#86909C] mt-0.5 truncate">{wo.machine}</p>
                        </div>
                        <div className="rounded-xl bg-[#121314] border border-[#262B31] p-3">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Specifications</p>
                          <p className="text-xs text-[#F2F4F6] mt-1 leading-relaxed">
                            {so?.specifications || 'No specification notes added.'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#121314] border border-[#262B31] p-3">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#86909C]">Design Details</p>
                          <p className="text-xs text-[#F2F4F6] mt-1 leading-relaxed">
                            {so?.designDetails || 'Standard approved artwork.'}
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-[#262B31]">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                          <thead>
                            <tr className="bg-[#141618] border-b border-[#24282E] text-[10px] font-mono uppercase tracking-wider text-[#86909C]">
                              <th className="py-2 px-3">Step</th>
                              <th className="py-2 px-3">Machine</th>
                              <th className="py-2 px-3">Worker</th>
                              <th className="py-2 px-3 text-right">Input</th>
                              <th className="py-2 px-3 text-right">Produced</th>
                              <th className="py-2 px-3 text-right">Rejected</th>
                              <th className="py-2 px-3 text-right">Wastage</th>
                              <th className="py-2 px-3 text-right">Pending</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#23272D] text-xs">
                            {wo.stages.map((st, idx) => (
                              <tr key={st.id} className="bg-[#121314]">
                                <td className="py-2 px-3 font-medium text-[#F2F4F6]">
                                  {idx + 1}. {st.name}
                                </td>
                                <td className="py-2 px-3 font-mono text-[11px] text-[#86909C]">{st.machine}</td>
                                <td className="py-2 px-3 text-[#86909C]">{st.assignedOperator}</td>
                                <td className="py-2 px-3 text-right font-mono text-[#F2F4F6]">{formatNumber(st.inputQty)}</td>
                                <td className="py-2 px-3 text-right font-mono font-semibold text-[#2FB463]">{formatNumber(st.producedQty)}</td>
                                <td className="py-2 px-3 text-right font-mono text-[#FF5A5D]">{formatNumber(st.rejectedQty)}</td>
                                <td className="py-2 px-3 text-right font-mono text-[#F3BA59]">{formatNumber(st.wastageQty)}</td>
                                <td className="py-2 px-3 text-right font-mono text-[#86909C]">{formatNumber(st.pendingQty)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* ==================== TAB 2: ORDERS WAITING TO BE PLANNED ==================== */}
      {view === 'queue' && (
        <Card padded={false}>
          {unscheduledOrders.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-7 w-7 text-[#2FB463]" />}
              title="All orders are planned!"
              description="Every open Sales Order already has a production plan. Create a new order to see it here."
              action={
                <Button variant="primary" size="sm" onClick={() => setActiveSection('sales_orders')}>
                  Go to Sales Orders
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[#22272D]">
              {unscheduledOrders.map((so) => {
                const meta = PRODUCT_CATALOG[so.productName];
                return (
                  <div key={so.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#1B1E22] transition-colors">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ProductBadgeIcon product={so.productName} size="lg" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#2FB463]">{so.orderNumber}</span>
                          <Badge tone={priorityTone(so.priority)}>{so.priority}</Badge>
                        </div>
                        <p className="font-display font-bold text-sm text-[#F2F4F6] mt-0.5 truncate">
                          {so.customerName}
                        </p>
                        <p className="text-xs text-[#86909C] mt-0.5">
                          {so.productName} · {formatNumber(so.quantity)} {meta.unitLabel} ·{' '}
                          <span className="inline-flex items-center gap-1 font-mono">
                            <CalendarDays className="h-3 w-3" /> Due {formatShortDate(so.dueDate)}
                          </span>
                        </p>
                      </div>
                    </div>
                    {canManage && (
                      <Button variant="primary" size="sm" onClick={() => openAssignPage(so)}>
                        Create Plan
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ==================== TAB 3: UNIQUE SHIFT CAPACITY BOARD ==================== */}
      {view === 'shifts' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(['Shift A', 'Shift B', 'Shift C'] as const).map((shiftName) => {
            const list = filteredPlans.filter((w) => w.shift === shiftName);
            const activeCnt = list.filter((w) => w.status === 'active').length;
            const delayedCnt = list.filter((w) => w.status === 'delayed').length;
            const scheduledUnits = list
              .filter((w) => w.status !== 'completed')
              .reduce((acc, w) => acc + w.targetQty, 0);
            const loadPct = Math.round((scheduledUnits / shiftCapacity) * 100);
            const barWidth = Math.min(100, loadPct);
            const loadTone =
              loadPct > 100
                ? 'bg-[#E0181B]'
                : loadPct >= 80
                  ? 'bg-[#E59D2C]'
                  : 'bg-[#2FB463]';
            const loadText =
              loadPct > 100
                ? 'text-[#FF5A5D]'
                : loadPct >= 80
                  ? 'text-[#F3BA59]'
                  : 'text-[#2FB463]';

            return (
              <Card key={shiftName} padded={false} className="flex flex-col">
                <div className="p-4 border-b border-[#24282E] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#F2F4F6]">{shiftName}</h3>
                      <p className="text-[11px] text-[#86909C]">
                        {activeCnt} running{delayedCnt > 0 ? ` · ${delayedCnt} delayed` : ''}
                      </p>
                    </div>
                    <Badge tone={list.length > 0 ? 'green' : 'neutral'}>{list.length} plans</Badge>
                  </div>

                  {/* Shift Capacity Load Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#86909C]">Open Load</span>
                      <span className={`font-mono font-bold ${loadText}`}>
                        {formatNumber(scheduledUnits)} / {formatNumber(shiftCapacity)} ({loadPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#24282E] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${loadTone}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3 space-y-2.5 flex-1">
                  {list.length === 0 ? (
                    <p className="text-xs text-[#86909C] text-center py-8 inline-flex w-full items-center justify-center gap-1.5">
                      <Pause className="h-3.5 w-3.5" /> No orders assigned
                    </p>
                  ) : (
                    list.map((wo) => {
                      const sum = summarizeWorkOrder(wo);
                      const unitLabel = getUnitLabel(wo.productName);
                      const due = getDueCountdown(wo.dueDate, wo.status === 'completed');
                      return (
                        <div
                          key={wo.id}
                          onClick={() => canManage && openManagePage(wo)}
                          className="group cursor-pointer rounded-xl bg-[#121314] border border-[#262B31] hover:border-[#2FB463]/55 p-3.5 space-y-2.5 transition-all"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProductBadgeIcon product={wo.productName} size="sm" />
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-bold text-[#F2F4F6]">{wo.workOrderNumber}</p>
                                <p className="text-[11px] text-[#86909C] truncate">{wo.productName}</p>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-bold text-[#2FB463]">{sum.stageProgressPct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#24282E] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${wo.status === 'delayed' ? 'bg-[#E0181B]' : 'bg-[#2FB463]'}`}
                              style={{ width: `${Math.min(100, sum.stageProgressPct)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#86909C]">
                            <span className="truncate">
                              {formatNumber(wo.targetQty)} {unitLabel} · {sum.activeStage?.name ?? 'Done'}
                            </span>
                            <span
                              className={`shrink-0 font-semibold ${
                                due.tone === 'red'
                                  ? 'text-[#FF5A5D]'
                                  : due.tone === 'amber'
                                    ? 'text-[#F3BA59]'
                                    : 'text-[#86909C]'
                              }`}
                            >
                              {due.text}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
