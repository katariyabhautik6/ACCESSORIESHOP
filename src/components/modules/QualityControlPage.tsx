import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  MessageSquareText,
  Plus,
  RotateCcw,
  User,
  XCircle,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { PRODUCT_CATALOG, ProductType, QCStatus } from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MetricTile,
  Modal,
  ProductBadgeIcon,
  Select,
  Textarea,
} from '../ui';
import { formatNumber, formatShortDate } from '../../utils/format';
import { qcStatusTone } from '../../utils/badges';

export function QualityControlPage() {
  const { db, user, addInspection, updateInspectionStatus, setActiveSection } = useERP();
  const [createOpen, setCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | QCStatus>('all');
  const [form, setForm] = useState({
    workOrderNumber: db.workOrders[0]?.workOrderNumber ?? 'WO-8801',
    batchSize: 500,
    inspectedQty: 500,
    acceptedQty: 482,
    rejectedQty: 12,
    wastageQty: 6,
    defectReason: 'Surface finish / stitch tolerance variance',
    remarks: '',
  });
  const [formError, setFormError] = useState('');

  const canInspect =
    user?.role === 'admin' ||
    user?.role === 'production_manager' ||
    user?.role === 'production_operator';

  const filteredInspections = useMemo(() => {
    if (statusFilter === 'all') return db.inspections;
    return db.inspections.filter((q) => q.status === statusFilter);
  }, [db.inspections, statusFilter]);

  const statusCounts = useMemo(
    () => ({
      all: db.inspections.length,
      pending: db.inspections.filter((q) => q.status === 'pending').length,
      passed: db.inspections.filter((q) => q.status === 'passed').length,
      rework: db.inspections.filter((q) => q.status === 'rework').length,
      rejected: db.inspections.filter((q) => q.status === 'rejected').length,
    }),
    [db.inspections]
  );

  const salesOrderById = useMemo(() => {
    const map = new Map<string, (typeof db.salesOrders)[number]>();
    db.salesOrders.forEach((so) => map.set(so.id, so));
    return map;
  }, [db.salesOrders]);

  const workOrderByNumber = useMemo(() => {
    const map = new Map<string, (typeof db.workOrders)[number]>();
    db.workOrders.forEach((wo) => map.set(wo.workOrderNumber, wo));
    return map;
  }, [db.workOrders]);

  const stats = useMemo(() => {
    const inspected = db.inspections.reduce((s, q) => s + q.inspectedQty, 0);
    const accepted = db.inspections.reduce((s, q) => s + q.passedQty, 0);
    const rejected = db.inspections.reduce((s, q) => s + q.failedQty, 0);
    const wastage = db.inspections.reduce((s, q) => s + (q.wastageQty ?? 0), 0);
    const yieldRate = inspected > 0 ? ((accepted / inspected) * 100).toFixed(2) : '100.0';
    const holds = db.inspections.filter((q) => q.status === 'rework' || q.status === 'rejected').length;
    return { inspected, accepted, rejected, wastage, yieldRate, holds };
  }, [db.inspections]);

  const accountedTotal =
    Number(form.acceptedQty) + Number(form.rejectedQty) + Number(form.wastageQty);
  const remainingInspect = Math.max(0, Number(form.inspectedQty) - accountedTotal);
  const invalidEntry =
    Number(form.inspectedQty) < 1 ||
    Number(form.acceptedQty) < 0 ||
    Number(form.rejectedQty) < 0 ||
    Number(form.wastageQty) < 0 ||
    accountedTotal > Number(form.inspectedQty);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (invalidEntry) {
      setFormError(
        `Accepted (${form.acceptedQty}) + Rejected (${form.rejectedQty}) + Wastage (${form.wastageQty}) = ${accountedTotal} cannot exceed Inspected Qty (${form.inspectedQty}).`
      );
      return;
    }
    const wo = db.workOrders.find((w) => w.workOrderNumber === form.workOrderNumber);
    const inspectedQty = Number(form.inspectedQty);
    const rejectedQty = Number(form.rejectedQty);
    const wastageQty = Number(form.wastageQty);
    const acceptedQty = Number(form.acceptedQty);
    const status: QCStatus =
      (rejectedQty + wastageQty) / inspectedQty > 0.08 ? 'rework' : 'passed';

    addInspection({
      workOrderNumber: form.workOrderNumber,
      salesOrderId: wo?.salesOrderId,
      productName: wo?.productName ?? 'Garment Accessory Batch',
      batchSize: Math.max(inspectedQty, Number(form.batchSize)),
      inspectedQty,
      passedQty: acceptedQty,
      failedQty: rejectedQty,
      wastageQty,
      defectReason:
        form.defectReason.trim() ||
        (rejectedQty + wastageQty === 0 ? 'No defects found' : 'Tolerance variance'),
      inspector: user?.name ?? 'Meera Joshi',
      status,
      remarks: form.remarks.trim() || undefined,
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* QC KPIs with real photos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="First-Pass Yield"
          value={`${stats.yieldRate}%`}
          sublabel={`${formatNumber(stats.accepted)} accepted`}
          backdrop="quality"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Units Inspected"
          value={formatNumber(stats.inspected)}
          sublabel={`${db.inspections.length} lots checked`}
          backdrop="quantity"
          tone="green"
        />
        <MetricTile
          label="Rejected Qty"
          value={formatNumber(stats.rejected)}
          sublabel={`${stats.holds} QC hold(s)`}
          backdrop="rejection"
          tone="red"
          valueClassName="!text-[#FF4D50]"
        />
        <MetricTile
          label="Wastage Qty"
          value={formatNumber(stats.wastage)}
          sublabel="Scrap & trim loss"
          backdrop="wastage"
          tone="amber"
          valueClassName="!text-[#F3BA59]"
        />
      </div>

      {/* Simplified Filter Bar + New Inspection Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { key: 'all', label: 'All' },
            { key: 'pending', label: 'Pending' },
            { key: 'passed', label: 'Accepted' },
            { key: 'rework', label: 'Rework' },
            { key: 'rejected', label: 'Rejected' },
          ] as const).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  active
                    ? tab.key === 'rejected'
                      ? 'bg-[#E0181B] border-[#E0181B] text-white'
                      : 'bg-[#2FB463] border-[#2FB463] text-white'
                    : 'bg-[#17191B] border-[#272C32] text-[#86909C] hover:text-[#F2F4F6]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono ${
                    active ? 'opacity-90' : 'opacity-65'
                  }`}
                >
                  {statusCounts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        {canInspect && (
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
          >
            New Inspection
          </Button>
        )}
      </div>

      {/* Simple, Airy QC Cards (zero nested clutter) */}
      <div className="grid grid-cols-1 gap-3.5">
        {filteredInspections.length === 0 ? (
          <Card>
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-[#2FB463]" />}
              title="No inspections here"
              description="Try another filter or add a new inspection."
            />
          </Card>
        ) : (
          filteredInspections.map((qc) => {
            const wastage = qc.wastageQty ?? 0;
            const total = Math.max(1, qc.inspectedQty);
            const passPct = Math.round((qc.passedQty / total) * 100);
            const isAlert = qc.status === 'rework' || qc.status === 'rejected';
            const wo = workOrderByNumber.get(qc.workOrderNumber);
            const so = qc.salesOrderId
              ? salesOrderById.get(qc.salesOrderId)
              : wo
                ? salesOrderById.get(wo.salesOrderId)
                : undefined;
            const unitLabel = PRODUCT_CATALOG[qc.productName as ProductType]?.unitLabel ?? 'pcs';

            const statusLabel =
              qc.status === 'passed'
                ? 'Accepted'
                : qc.status === 'rework'
                  ? 'Rework'
                  : qc.status === 'rejected'
                    ? 'Rejected'
                    : 'Pending';

            return (
              <Card
                key={qc.id}
                accent={isAlert ? 'red' : qc.status === 'passed' ? 'green' : 'none'}
                className="p-5 space-y-4 hover:border-[#39424C] transition-all"
              >
                {/* Row 1: Product + Status + Action Buttons */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductBadgeIcon product={qc.productName} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-base text-[#F2F4F6] truncate">
                          {qc.productName}
                        </h3>
                        {so && (
                          <span className="text-xs text-[#86909C] truncate">
                            {so.customerName}
                          </span>
                        )}
                        <Badge tone={qcStatusTone(qc.status)} dot>
                          {statusLabel}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#86909C] mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#2FB463]">{qc.inspectionCode}</span>
                        <span>·</span>
                        <span className="font-mono">{qc.workOrderNumber}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" /> {qc.inspector}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" /> {formatShortDate(qc.date)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {canInspect && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        variant={qc.status === 'passed' ? 'primary' : 'secondary'}
                        size="sm"
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        onClick={() => updateInspectionStatus(qc.id, 'passed')}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={
                          qc.status === 'rework'
                            ? '!bg-[#E59D2C]/20 !border-[#E59D2C] !text-[#F3BA59]'
                            : ''
                        }
                        icon={<RotateCcw className="h-3.5 w-3.5 text-[#E59D2C]" />}
                        onClick={() => updateInspectionStatus(qc.id, 'rework')}
                      >
                        Rework
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        icon={<XCircle className="h-3.5 w-3.5" />}
                        onClick={() => updateInspectionStatus(qc.id, 'rejected')}
                      >
                        Reject
                      </Button>
                      {qc.status === 'passed' && (user?.role === 'admin' || user?.role === 'production_manager') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveSection('final_production')}
                        >
                          Final
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* Row 2: One Clean Summary Bar + Numbers (no nested boxes!) */}
                <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span
                      className={`font-display text-lg font-bold tabular-nums w-12 shrink-0 ${
                        isAlert ? 'text-[#FF5A5D]' : 'text-[#2FB463]'
                      }`}
                    >
                      {passPct}%
                    </span>
                    <div className="h-2 flex-1 rounded-full bg-[#24282E] overflow-hidden flex">
                      {qc.passedQty > 0 && (
                        <div
                          className="h-full bg-[#2FB463] transition-all duration-500"
                          style={{ width: `${(qc.passedQty / total) * 100}%` }}
                        />
                      )}
                      {qc.failedQty > 0 && (
                        <div
                          className="h-full bg-[#E0181B] transition-all duration-500"
                          style={{ width: `${(qc.failedQty / total) * 100}%` }}
                        />
                      )}
                      {wastage > 0 && (
                        <div
                          className="h-full bg-[#E59D2C] transition-all duration-500"
                          style={{ width: `${(wastage / total) * 100}%` }}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs shrink-0">
                    <span>
                      <strong className="font-mono text-[#F2F4F6] tabular-nums">{formatNumber(qc.inspectedQty)}</strong>{' '}
                      <span className="text-[#86909C]">{unitLabel}</span>
                    </span>
                    <span>
                      <strong className="font-mono text-[#2FB463] tabular-nums">{formatNumber(qc.passedQty)}</strong>{' '}
                      <span className="text-[#86909C]">Good</span>
                    </span>
                    <span>
                      <strong className={`font-mono tabular-nums ${qc.failedQty > 0 ? 'text-[#FF5A5D]' : 'text-[#86909C]'}`}>
                        {formatNumber(qc.failedQty)}
                      </strong>{' '}
                      <span className="text-[#86909C]">Rej</span>
                    </span>
                    <span>
                      <strong className={`font-mono tabular-nums ${wastage > 0 ? 'text-[#F3BA59]' : 'text-[#86909C]'}`}>
                        {formatNumber(wastage)}
                      </strong>{' '}
                      <span className="text-[#86909C]">Waste</span>
                    </span>
                  </div>
                </div>

                {/* Row 3: Simple Single-Line Issue & Note */}
                <div className="pt-3 border-t border-[#24282E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <p className="inline-flex items-start gap-2 text-[#F2F4F6] min-w-0">
                    <AlertTriangle
                      className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${qc.failedQty > 0 ? 'text-[#FF5A5D]' : 'text-[#86909C]'}`}
                    />
                    <span className="truncate">{qc.defectReason}</span>
                  </p>
                  {qc.remarks && (
                    <p className="inline-flex items-center gap-1.5 text-[#86909C] italic min-w-0 sm:shrink-0 sm:max-w-[42%]">
                      <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-[#2FB463]" />
                      <span className="truncate">{qc.remarks}</span>
                    </p>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Record Quality Inspection Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Quality Control Inspection"
        subtitle="Capture accepted, rejected, defect details, wastage, and remarks."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="qc-form" disabled={invalidEntry}>
              Save Inspection
            </Button>
          </>
        }
      >
        <form id="qc-form" onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Work Order"
            value={form.workOrderNumber}
            onChange={(e) => setForm({ ...form, workOrderNumber: e.target.value })}
          >
            {db.workOrders.map((w) => (
              <option key={w.id} value={w.workOrderNumber}>
                {w.workOrderNumber} · {w.salesOrderNumber} · {w.productName}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Inspected Qty"
              type="number"
              min={1}
              value={form.inspectedQty}
              onChange={(e) => {
                setForm({ ...form, inspectedQty: Number(e.target.value), batchSize: Number(e.target.value) });
                setFormError('');
              }}
            />
            <Input
              label="Accepted Qty"
              type="number"
              min={0}
              value={form.acceptedQty}
              onChange={(e) => {
                setForm({ ...form, acceptedQty: Number(e.target.value) });
                setFormError('');
              }}
            />
            <Input
              label="Rejected Qty"
              type="number"
              min={0}
              value={form.rejectedQty}
              onChange={(e) => {
                setForm({ ...form, rejectedQty: Number(e.target.value) });
                setFormError('');
              }}
            />
            <Input
              label="Wastage Qty"
              type="number"
              min={0}
              value={form.wastageQty}
              onChange={(e) => {
                setForm({ ...form, wastageQty: Number(e.target.value) });
                setFormError('');
              }}
            />
          </div>

          <div className="rounded-lg bg-[#121314] border border-[#262B31] px-3.5 py-2.5 flex items-center justify-between text-xs font-mono">
            <span className="text-[#86909C]">Unaccounted / Balance</span>
            <span className={invalidEntry ? 'text-[#FF5A5D] font-bold' : 'text-[#2FB463] font-bold'}>
              {invalidEntry ? 'EXCEEDS INSPECTED' : `${formatNumber(remainingInspect)} units`}
            </span>
          </div>

          {(invalidEntry || formError) && (
            <div className="rounded-lg bg-[#E0181B]/12 border border-[#E0181B]/45 px-3 py-2 text-xs text-[#FF6B6D] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {formError ||
                  `Accepted + Rejected + Wastage (${accountedTotal}) exceeds Inspected Qty (${form.inspectedQty}).`}
              </span>
            </div>
          )}

          <Input
            label="Defects / Primary Defect Reason"
            value={form.defectReason}
            onChange={(e) => setForm({ ...form, defectReason: e.target.value })}
            placeholder="e.g. Foil registration drift, burr, shade variance..."
          />
          <Textarea
            label="Inspection Remarks"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder="Corrective action, rework instructions, dispatch clearance note..."
          />
        </form>
      </Modal>
    </div>
  );
}
