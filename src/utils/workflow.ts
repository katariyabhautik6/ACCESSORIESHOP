import {
  FLOOR_OPERATORS,
  PRODUCT_WORKFLOWS,
  ProductType,
  StageRecord,
  StageStatus,
  WorkOrder,
} from '../types/erp';

export function buildStagesForProduct(
  productName: string,
  targetQty: number,
  primaryOperator = 'Suresh Yadav',
  workOrderSeed = 'wo'
): StageRecord[] {
  const workflow =
    PRODUCT_WORKFLOWS[productName as ProductType] ?? PRODUCT_WORKFLOWS['PU Labels'];

  return workflow.map((step, idx) => ({
    id: `${workOrderSeed}-stg-${idx + 1}`,
    sequence: idx + 1,
    name: step.name,
    assignedOperator:
      idx === 0 || idx === 1
        ? primaryOperator
        : FLOOR_OPERATORS[(idx + 1) % FLOOR_OPERATORS.length],
    machine: step.machine,
    status: 'pending' as StageStatus,
    inputQty: idx === 0 ? targetQty : 0,
    producedQty: 0,
    rejectedQty: 0,
    wastageQty: 0,
    pendingQty: idx === 0 ? targetQty : 0,
    remarks: '',
    logs: [],
  }));
}

export function computePendingQty(
  inputQty: number,
  producedQty: number,
  rejectedQty: number,
  wastageQty: number
): number {
  return Math.max(0, inputQty - producedQty - rejectedQty - wastageQty);
}

export interface StageValidationResult {
  valid: boolean;
  error?: string;
  pendingQty: number;
}

export function validateStageQuantities(
  inputQty: number,
  producedQty: number,
  rejectedQty: number,
  wastageQty: number,
  maxAllowedInput: number,
  prevStageName?: string
): StageValidationResult {
  if (
    Number.isNaN(inputQty) ||
    Number.isNaN(producedQty) ||
    Number.isNaN(rejectedQty) ||
    Number.isNaN(wastageQty)
  ) {
    return { valid: false, error: 'All quantity fields must be valid numbers.', pendingQty: 0 };
  }
  if (inputQty < 0 || producedQty < 0 || rejectedQty < 0 || wastageQty < 0) {
    return { valid: false, error: 'Quantities cannot be negative.', pendingQty: 0 };
  }
  if (inputQty > maxAllowedInput) {
    return {
      valid: false,
      error: prevStageName
        ? `Input Qty (${inputQty}) cannot exceed previous stage "${prevStageName}" produced output (${maxAllowedInput}).`
        : `Input Qty (${inputQty}) cannot exceed order target quantity (${maxAllowedInput}).`,
      pendingQty: 0,
    };
  }
  const accounted = producedQty + rejectedQty + wastageQty;
  if (accounted > inputQty) {
    return {
      valid: false,
      error: `Invalid entry: Produced (${producedQty}) + Rejected (${rejectedQty}) + Wastage (${wastageQty}) = ${accounted}, which exceeds Input Qty (${inputQty}).`,
      pendingQty: 0,
    };
  }
  const pendingQty = inputQty - accounted;
  return { valid: true, pendingQty };
}

export function summarizeWorkOrder(wo: WorkOrder) {
  const stages = wo.stages ?? [];
  const totalStages = stages.length;
  const completedStages = stages.filter((s) => s.status === 'completed').length;
  const totalRejected = stages.reduce((s, st) => s + st.rejectedQty, 0);
  const totalWastage = stages.reduce((s, st) => s + st.wastageQty, 0);
  const stageProgressPct =
    totalStages > 0
      ? Math.round(
          stages.reduce((acc, st) => {
            if (st.status === 'completed') return acc + 1;
            if (st.inputQty > 0) {
              return acc + Math.min(0.95, st.producedQty / Math.max(1, st.inputQty));
            }
            return acc;
          }, 0) /
            totalStages *
            100
        )
      : Math.round((wo.producedQty / Math.max(1, wo.targetQty)) * 100);

  const activeStage =
    stages.find((s) => s.status === 'in_progress' || s.status === 'on_hold') ??
    stages.find((s) => s.status === 'pending') ??
    stages[stages.length - 1];

  return {
    totalStages,
    completedStages,
    totalRejected,
    totalWastage,
    stageProgressPct,
    activeStage,
  };
}

export function getStageStatusLabel(status: StageStatus): string {
  const map: Record<StageStatus, string> = {
    pending: 'Pending',
    in_progress: 'In Progress',
    on_hold: 'On Hold',
    completed: 'Completed',
  };
  return map[status];
}
