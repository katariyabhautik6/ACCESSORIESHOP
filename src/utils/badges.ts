import { InvoiceStatus, OrderStatus, Priority, ProductionStage, QCStatus, WorkOrder } from '../types/erp';
import { BadgeTone } from '../components/ui';

export function orderStatusTone(status: OrderStatus): BadgeTone {
  switch (status) {
    case 'completed':
      return 'green';
    case 'delayed':
    case 'cancelled':
      return 'red';
    case 'in_production':
    case 'confirmed':
      return 'steel';
    case 'quality_check':
    case 'pending':
      return 'amber';
  }
}

export function priorityTone(priority: Priority): BadgeTone {
  switch (priority) {
    case 'critical':
      return 'red';
    case 'high':
      return 'amber';
    case 'medium':
      return 'steel';
    case 'low':
      return 'neutral';
  }
}

export function workOrderStatusTone(status: WorkOrder['status']): BadgeTone {
  switch (status) {
    case 'completed':
      return 'green';
    case 'delayed':
      return 'red';
    case 'active':
      return 'green';
    case 'paused':
      return 'amber';
  }
}

export function stageTone(stage: ProductionStage): BadgeTone {
  switch (stage) {
    case 'completed':
      return 'green';
    case 'qc_check':
      return 'amber';
    case 'queued':
      return 'neutral';
    default:
      return 'steel';
  }
}

export function qcStatusTone(status: QCStatus): BadgeTone {
  switch (status) {
    case 'passed':
      return 'green';
    case 'rejected':
    case 'rework':
      return 'red';
    case 'pending':
      return 'amber';
  }
}

export function invoiceStatusTone(status: InvoiceStatus): BadgeTone {
  switch (status) {
    case 'paid':
      return 'green';
    case 'overdue':
      return 'red';
    case 'issued':
      return 'steel';
    case 'draft':
      return 'neutral';
  }
}
