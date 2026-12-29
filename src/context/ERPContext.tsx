import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActivityEntry,
  AuthUser,
  ERPDatabase,
  InventoryItem,
  Invoice,
  InvoiceStatus,
  NavSection,
  OrderStatus,
  PlantSettings,
  PRODUCT_CATALOG,
  ProductionStage,
  QCStatus,
  QualityInspection,
  ROLE_DEFINITIONS,
  SalesOrder,
  StageRecord,
  StageStatus,
  StageUpdateLog,
  TallyTransferRecord,
  ToastMessage,
  UserRole,
  WorkOrder,
} from '../types/erp';
import {
  loadActiveSection,
  loadDatabase,
  loadSession,
  resetDatabase,
  saveActiveSection,
  saveDatabase,
  saveSession,
} from '../services/storage';
import { generateId, getInitials, getOrderStatusLabel, getStageLabel, STAGE_SEQUENCE } from '../utils/format';
import { buildStagesForProduct, validateStageQuantities } from '../utils/workflow';

interface ERPContextValue {
  db: ERPDatabase;
  user: AuthUser | null;
  activeSection: NavSection;
  globalSearch: string;
  toasts: ToastMessage[];
  setActiveSection: (section: NavSection) => void;
  setGlobalSearch: (query: string) => void;
  loginWithRole: (role: UserRole, customEmail?: string, customName?: string) => void;
  loginWithCredentials: (email: string, password: string, selectedRole: UserRole) => { ok: boolean; error?: string };
  switchRole: (role: UserRole) => void;
  logout: () => void;
  dismissToast: (id: string) => void;
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  // Sales Orders
  addSalesOrder: (
    order: Omit<SalesOrder, 'id' | 'totalAmount' | 'producedQuantity' | 'orderNumber' | 'orderDate'> & {
      orderNumber?: string;
      orderDate?: string;
    },
    options?: { sendToProduction?: boolean }
  ) => SalesOrder;
  updateSalesOrderStatus: (id: string, status: OrderStatus) => void;
  updateSalesOrder: (id: string, patch: Partial<SalesOrder>) => void;
  deleteSalesOrder: (id: string) => void;
  sendOrderToProduction: (salesOrderId: string) => WorkOrder | null;
  // Production / Work Orders
  addWorkOrder: (wo: Omit<WorkOrder, 'id' | 'workOrderNumber' | 'producedQty' | 'defectQty' | 'efficiency' | 'stages'> & { stages?: StageRecord[] }) => void;
  assignSalesOrderWithPlan: (
    salesOrderId: string,
    plan: {
      line: string;
      machine: string;
      operatorName: string;
      shift: WorkOrder['shift'];
      priority: WorkOrder['priority'];
      dueDate: string;
      stages: Array<{ name: string; machine: string; assignedOperator: string }>;
    }
  ) => WorkOrder | null;
  updateWorkOrderStage: (
    workOrderId: string,
    stageId: string,
    update: {
      inputQty: number;
      producedQty: number;
      rejectedQty: number;
      wastageQty: number;
      status: StageStatus;
      remarks: string;
    }
  ) => { ok: boolean; error?: string };
  manageWorkOrderStages: (workOrderId: string, nextStages: StageRecord[]) => void;
  logProductionOutput: (id: string, goodQty: number, defectQty: number) => void;
  advanceWorkOrderStage: (id: string, nextStage?: ProductionStage) => void;
  toggleWorkOrderStatus: (id: string, status: WorkOrder['status']) => void;
  // Inventory
  adjustInventoryStock: (id: string, delta: number, note?: string) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'lastRestocked'>) => void;
  // Quality Control
  addInspection: (inspection: Omit<QualityInspection, 'id' | 'inspectionCode' | 'date'>) => void;
  updateInspectionStatus: (id: string, status: QCStatus, remarks?: string) => void;
  // Billing / Invoices & Tally Demo Simulation
  createInvoiceFromOrder: (salesOrderId: string, customerGstin: string) => void;
  updateInvoiceStatus: (id: string, status: InvoiceStatus, paymentMode?: Invoice['paymentMode']) => void;
  finalizeProductionOrder: (salesOrderId: string, readyQty: number) => void;
  transferOrderToTallyDemo: (
    salesOrderId: string,
    payload: {
      customerGstin: string;
      finalQuantity: number;
      notes?: string;
    }
  ) => TallyTransferRecord | null;
  // Settings & Data
  updateSettings: (patch: Partial<PlantSettings>) => void;
  resetAllData: () => void;
  importDatabase: (incoming: ERPDatabase) => { ok: boolean; error?: string };
  // Derived alerts
  lowStockItems: InventoryItem[];
  delayedOrders: SalesOrder[];
  overdueInvoices: Invoice[];
  criticalAlertCount: number;
}

const ERPContext = createContext<ERPContextValue | undefined>(undefined);

export function ERPProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<ERPDatabase>(() => loadDatabase());
  const [user, setUser] = useState<AuthUser | null>(() => loadSession());
  const [activeSection, setActiveSectionState] = useState<NavSection>(() => {
    const savedSection = loadActiveSection();
    const savedUser = loadSession();
    if (savedUser) {
      const def = ROLE_DEFINITIONS[savedUser.role];
      if (savedSection && def.allowedSections.includes(savedSection)) {
        return savedSection;
      }
      return def.defaultSection;
    }
    return 'dashboard';
  });
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist DB to LocalStorage whenever it changes
  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  // Persist auth session
  useEffect(() => {
    saveSession(user);
  }, [user]);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const appendActivity = useCallback(
    (
      draft: ERPDatabase,
      entry: Omit<ActivityEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>,
      actorOverride?: AuthUser
    ): ERPDatabase => {
      const actor = actorOverride ?? user;
      const newEntry: ActivityEntry = {
        id: generateId('act'),
        timestamp: new Date().toISOString(),
        actorName: actor?.name ?? 'System',
        actorRole: actor?.role ?? 'admin',
        ...entry,
      };
      return {
        ...draft,
        lastUpdated: new Date().toISOString(),
        activities: [newEntry, ...draft.activities].slice(0, 80),
      };
    },
    [user]
  );

  const setActiveSection = useCallback(
    (section: NavSection) => {
      if (user) {
        const allowed = ROLE_DEFINITIONS[user.role].allowedSections;
        if (!allowed.includes(section)) {
          pushToast('Access restricted', `${ROLE_DEFINITIONS[user.role].label} cannot open this module.`, 'warning');
          return;
        }
      }
      setActiveSectionState(section);
      saveActiveSection(section);
    },
    [user, pushToast]
  );

  const loginWithRole = useCallback(
    (role: UserRole, customEmail?: string, customName?: string) => {
      const def = ROLE_DEFINITIONS[role];
      const name = customName?.trim() || def.demoName;
      const nextUser: AuthUser = {
        id: `usr-${role}`,
        name,
        email: customEmail?.trim() || def.demoEmail,
        role,
        department: def.department,
        employeeCode: def.employeeCode,
        shift: def.shift,
        avatarInitials: getInitials(name),
        loginAt: new Date().toISOString(),
      };
      setUser(nextUser);
      setActiveSectionState(def.defaultSection);
      saveActiveSection(def.defaultSection);
      setDb((prev) =>
        appendActivity(
          prev,
          {
            module: 'auth',
            action: 'Session Started',
            details: `${nextUser.name} signed in as ${def.label} (${def.department}).`,
            severity: 'normal',
            refCode: def.employeeCode,
          },
          nextUser
        )
      );
      pushToast(`Signed in as ${def.label}`, `Welcome back, ${nextUser.name}.`, 'success');
    },
    [appendActivity, pushToast]
  );

  const loginWithCredentials = useCallback(
    (email: string, password: string, selectedRole: UserRole) => {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        return { ok: false, error: 'Enter a valid corporate email address.' };
      }
      if (password.trim().length < 4) {
        return { ok: false, error: 'Password must be at least 4 characters.' };
      }
      // Check if credentials match a known demo role, else allow signing into selectedRole in local ERP mode
      const matchedRole = (Object.keys(ROLE_DEFINITIONS) as UserRole[]).find(
        (r) =>
          ROLE_DEFINITIONS[r].demoEmail.toLowerCase() === trimmedEmail &&
          ROLE_DEFINITIONS[r].demoPassword === password
      );
      const targetRole = matchedRole ?? selectedRole;
      const derivedName =
        trimmedEmail === ROLE_DEFINITIONS[targetRole].demoEmail.toLowerCase()
          ? ROLE_DEFINITIONS[targetRole].demoName
          : trimmedEmail
              .split('@')[0]
              .split(/[._-]/)
              .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
              .join(' ');
      loginWithRole(targetRole, trimmedEmail, derivedName);
      return { ok: true };
    },
    [loginWithRole]
  );

  const switchRole = useCallback(
    (role: UserRole) => {
      const def = ROLE_DEFINITIONS[role];
      const nextUser: AuthUser = {
        id: `usr-${role}`,
        name: def.demoName,
        email: def.demoEmail,
        role,
        department: def.department,
        employeeCode: def.employeeCode,
        shift: def.shift,
        avatarInitials: getInitials(def.demoName),
        loginAt: new Date().toISOString(),
      };
      setUser(nextUser);
      setActiveSectionState(def.defaultSection);
      saveActiveSection(def.defaultSection);
    },
    []
  );

  const logout = useCallback(() => {
    if (user) {
      setDb((prev) =>
        appendActivity(prev, {
          module: 'auth',
          action: 'Session Ended',
          details: `${user.name} signed out safely.`,
          severity: 'normal',
          refCode: user.employeeCode,
        })
      );
    }
    setUser(null);
    setGlobalSearch('');
  }, [appendActivity, user]);

  // --- Sales Orders CRUD ---
  const addSalesOrder: ERPContextValue['addSalesOrder'] = useCallback(
    (orderData, options) => {
      const maxExisting = db.salesOrders.reduce((max, o) => {
        const match = o.orderNumber.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 1040);
      const orderNumber =
        orderData.orderNumber?.trim() || `SO-2026-${maxExisting + 1}`;
      const productMeta = PRODUCT_CATALOG[orderData.productName];
      const shouldSchedule = Boolean(options?.sendToProduction);
      const newOrder: SalesOrder = {
        ...orderData,
        id: generateId('so'),
        orderNumber,
        productSku:
          orderData.productSku?.trim() ||
          `${productMeta.skuPrefix}-${(maxExisting + 1) % 1000}`,
        category: orderData.productName,
        producedQuantity: 0,
        totalAmount: orderData.quantity * orderData.unitPrice,
        orderDate: orderData.orderDate || new Date().toISOString().slice(0, 10),
        status: shouldSchedule ? 'confirmed' : orderData.status,
      };

      const maxWo = db.workOrders.reduce((max, w) => {
        const match = w.workOrderNumber.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 8800);

      const woId = generateId('wo');
      const autoWo: WorkOrder | null = shouldSchedule
        ? {
            id: woId,
            workOrderNumber: `WO-${maxWo + 1}`,
            salesOrderId: newOrder.id,
            salesOrderNumber: newOrder.orderNumber,
            productName: newOrder.productName,
            productSku: newOrder.productSku,
            targetQty: newOrder.quantity,
            producedQty: 0,
            defectQty: 0,
            stage: 'queued',
            line: productMeta.defaultLine,
            machine: productMeta.defaultMachine,
            operatorName: 'Suresh Yadav',
            shift: 'Shift A',
            priority: newOrder.priority,
            startDate: newOrder.orderDate,
            dueDate: newOrder.dueDate,
            efficiency: 0,
            status: 'active',
            assignedBy: user?.name ?? 'Sales Executive',
            assignedAt: new Date().toISOString(),
            stages: buildStagesForProduct(newOrder.productName, newOrder.quantity, 'Suresh Yadav', woId),
          }
        : null;

      setDb((prev) =>
        appendActivity(
          {
            ...prev,
            salesOrders: [newOrder, ...prev.salesOrders],
            workOrders: autoWo ? [autoWo, ...prev.workOrders] : prev.workOrders,
          },
          {
            module: 'sales_orders',
            action: autoWo ? 'Order Created & Sent to Production' : 'New Sales Order Created',
            details: `${newOrder.quantity.toLocaleString('en-IN')} ${productMeta.unitLabel} · ${newOrder.productName} for ${newOrder.customerName}${autoWo ? ` → ${autoWo.workOrderNumber} (${autoWo.line})` : ''}.`,
            severity: newOrder.priority === 'critical' ? 'warning' : 'success',
            refCode: orderNumber,
          }
        )
      );
      pushToast(
        autoWo ? 'Order created & scheduled' : 'Sales order created',
        autoWo
          ? `${orderNumber} linked to ${autoWo.workOrderNumber} on ${autoWo.line}.`
          : `${orderNumber} saved to LocalStorage.`
      );
      return newOrder;
    },
    [appendActivity, db.salesOrders, db.workOrders, pushToast]
  );

  const sendOrderToProduction = useCallback(
    (salesOrderId: string): WorkOrder | null => {
      const order = db.salesOrders.find((o) => o.id === salesOrderId);
      if (!order) return null;
      const existing = db.workOrders.find((w) => w.salesOrderId === salesOrderId);
      if (existing) {
        pushToast('Already scheduled', `${order.orderNumber} is linked to ${existing.workOrderNumber}.`, 'info');
        return existing;
      }
      const meta = PRODUCT_CATALOG[order.productName];
      const maxWo = db.workOrders.reduce((max, w) => {
        const match = w.workOrderNumber.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 8800);
      const woId = generateId('wo');
      const newWo: WorkOrder = {
        id: woId,
        workOrderNumber: `WO-${maxWo + 1}`,
        salesOrderId: order.id,
        salesOrderNumber: order.orderNumber,
        productName: order.productName,
        productSku: order.productSku,
        targetQty: order.quantity,
        producedQty: order.producedQuantity,
        defectQty: 0,
        stage: 'queued',
        line: meta.defaultLine,
        machine: meta.defaultMachine,
        operatorName: 'Suresh Yadav',
        shift: db.settings.activeShift,
        priority: order.priority,
        startDate: new Date().toISOString().slice(0, 10),
        dueDate: order.dueDate,
        efficiency: 0,
        status: 'active',
        assignedBy: user?.name ?? 'Production Manager',
        assignedAt: new Date().toISOString(),
        stages: buildStagesForProduct(order.productName, order.quantity, 'Suresh Yadav', woId),
      };
      setDb((prev) => {
        const salesOrders = prev.salesOrders.map((o) =>
          o.id === salesOrderId && o.status === 'pending'
            ? { ...o, status: 'confirmed' as OrderStatus }
            : o
        );
        return appendActivity(
          { ...prev, salesOrders, workOrders: [newWo, ...prev.workOrders] },
          {
            module: 'production',
            action: 'Sent to Production Planning',
            details: `${order.orderNumber} (${order.productName} · ${order.quantity.toLocaleString('en-IN')} ${meta.unitLabel}) queued as ${newWo.workOrderNumber} on ${meta.defaultLine}.`,
            severity: 'success',
            refCode: newWo.workOrderNumber,
          }
        );
      });
      pushToast('Sent to Production Planning', `${newWo.workOrderNumber} created on ${meta.defaultLine}.`);
      return newWo;
    },
    [appendActivity, db.salesOrders, db.settings.activeShift, db.workOrders, pushToast]
  );

  const updateSalesOrderStatus = useCallback(
    (id: string, status: OrderStatus) => {
      setDb((prev) => {
        const target = prev.salesOrders.find((o) => o.id === id);
        if (!target) return prev;
        const salesOrders = prev.salesOrders.map((o) =>
          o.id === id
            ? {
                ...o,
                status,
                producedQuantity: status === 'completed' ? o.quantity : o.producedQuantity,
              }
            : o
        );
        const workOrders = prev.workOrders.map((w) =>
          w.salesOrderId === id
            ? {
                ...w,
                status:
                  status === 'completed'
                    ? ('completed' as WorkOrder['status'])
                    : status === 'delayed'
                      ? ('delayed' as WorkOrder['status'])
                      : status === 'in_production'
                        ? ('active' as WorkOrder['status'])
                        : w.status,
                stage: status === 'completed' ? ('completed' as ProductionStage) : w.stage,
                producedQty: status === 'completed' ? w.targetQty : w.producedQty,
              }
            : w
        );
        return appendActivity(
          { ...prev, salesOrders, workOrders },
          {
            module: 'sales_orders',
            action: 'Order Status Updated',
            details: `${target.orderNumber} moved to ${getOrderStatusLabel(status)}.`,
            severity: status === 'delayed' ? 'critical' : status === 'completed' ? 'success' : 'normal',
            refCode: target.orderNumber,
          }
        );
      });
      pushToast('Order status updated', `Status changed to ${getOrderStatusLabel(status)}.`);
    },
    [appendActivity, pushToast]
  );

  const updateSalesOrder = useCallback(
    (id: string, patch: Partial<SalesOrder>) => {
      setDb((prev) => {
        const existing = prev.salesOrders.find((o) => o.id === id);
        if (!existing) return prev;
        const merged: SalesOrder = {
          ...existing,
          ...patch,
          category: patch.productName ?? existing.productName,
        };
        merged.totalAmount = merged.quantity * merged.unitPrice;
        merged.producedQuantity = Math.min(merged.producedQuantity, merged.quantity);

        const salesOrders = prev.salesOrders.map((o) => (o.id === id ? merged : o));
        // Keep linked Production Work Order in sync
        const workOrders = prev.workOrders.map((w) =>
          w.salesOrderId === id
            ? {
                ...w,
                salesOrderNumber: merged.orderNumber,
                productName: merged.productName,
                productSku: merged.productSku,
                targetQty: merged.quantity,
                producedQty: Math.min(w.producedQty, merged.quantity),
                dueDate: merged.dueDate,
                priority: merged.priority,
              }
            : w
        );

        return appendActivity(
          { ...prev, salesOrders, workOrders },
          {
            module: 'sales_orders',
            action: 'Sales Order Updated',
            details: `Updated ${merged.orderNumber} (${merged.productName} · ${merged.quantity.toLocaleString('en-IN')} units, due ${merged.dueDate}) & synced production plan.`,
            severity: 'normal',
            refCode: merged.orderNumber,
          }
        );
      });
      pushToast('Order updated', 'Changes saved & synced with Production Planning.');
    },
    [appendActivity, pushToast]
  );

  const deleteSalesOrder = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.salesOrders.find((o) => o.id === id);
        if (!target) return prev;
        return appendActivity(
          {
            ...prev,
            salesOrders: prev.salesOrders.filter((o) => o.id !== id),
            workOrders: prev.workOrders.filter((w) => w.salesOrderId !== id),
          },
          {
            module: 'sales_orders',
            action: 'Sales Order Removed',
            details: `Deleted ${target.orderNumber} (${target.customerName}) and any linked queued work order.`,
            severity: 'warning',
            refCode: target.orderNumber,
          }
        );
      });
      pushToast('Order deleted', 'Removed from LocalStorage.', 'warning');
    },
    [appendActivity, pushToast]
  );

  // --- Production Work Orders ---
  const addWorkOrder: ERPContextValue['addWorkOrder'] = useCallback(
    (woData) => {
      const maxWo = db.workOrders.reduce((max, w) => {
        const match = w.workOrderNumber.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 8800);
      const workOrderNumber = `WO-${maxWo + 1}`;
      const woId = generateId('wo');
      const newWo: WorkOrder = {
        ...woData,
        id: woId,
        workOrderNumber,
        producedQty: 0,
        defectQty: 0,
        efficiency: woData.stage === 'queued' ? 0 : 88,
        assignedBy: user?.name ?? 'Production Manager',
        assignedAt: new Date().toISOString(),
        stages:
          woData.stages && woData.stages.length > 0
            ? woData.stages
            : buildStagesForProduct(woData.productName, woData.targetQty, woData.operatorName, woId),
      };
      setDb((prev) =>
        appendActivity(
          { ...prev, workOrders: [newWo, ...prev.workOrders] },
          {
            module: 'production',
            action: 'Work Order Scheduled',
            details: `${workOrderNumber} assigned to ${newWo.line} (${newWo.operatorName}).`,
            severity: 'normal',
            refCode: workOrderNumber,
          }
        )
      );
      pushToast('Work order scheduled', `${workOrderNumber} added to shop floor.`);
    },
    [appendActivity, db.workOrders, pushToast, user?.name]
  );

  const assignSalesOrderWithPlan: ERPContextValue['assignSalesOrderWithPlan'] = useCallback(
    (salesOrderId, plan) => {
      const order = db.salesOrders.find((o) => o.id === salesOrderId);
      if (!order) return null;
      const existing = db.workOrders.find((w) => w.salesOrderId === salesOrderId);
      if (existing) {
        pushToast('Order already planned', `${order.orderNumber} is already linked to ${existing.workOrderNumber}.`, 'warning');
        return existing;
      }
      const maxWo = db.workOrders.reduce((max, w) => {
        const match = w.workOrderNumber.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 8800);
      const woId = generateId('wo');
      const workOrderNumber = `WO-${maxWo + 1}`;
      const stages: StageRecord[] = plan.stages.map((st, idx) => ({
        id: `${woId}-stg-${idx + 1}`,
        sequence: idx + 1,
        name: st.name.trim() || `Stage ${idx + 1}`,
        machine: st.machine.trim() || plan.machine,
        assignedOperator: st.assignedOperator.trim() || plan.operatorName,
        status: 'pending',
        inputQty: idx === 0 ? order.quantity : 0,
        producedQty: 0,
        rejectedQty: 0,
        wastageQty: 0,
        pendingQty: idx === 0 ? order.quantity : 0,
        remarks: '',
        logs: [],
      }));

      const newWo: WorkOrder = {
        id: woId,
        workOrderNumber,
        salesOrderId: order.id,
        salesOrderNumber: order.orderNumber,
        productName: order.productName,
        productSku: order.productSku,
        targetQty: order.quantity,
        producedQty: 0,
        defectQty: 0,
        stage: 'queued',
        line: plan.line,
        machine: plan.machine,
        operatorName: plan.operatorName,
        shift: plan.shift,
        priority: plan.priority,
        startDate: new Date().toISOString().slice(0, 10),
        dueDate: plan.dueDate,
        efficiency: 0,
        status: 'active',
        assignedBy: user?.name ?? 'Production Manager',
        assignedAt: new Date().toISOString(),
        stages,
      };

      setDb((prev) => {
        const salesOrders = prev.salesOrders.map((o) =>
          o.id === order.id && o.status === 'pending'
            ? { ...o, status: 'confirmed' as OrderStatus }
            : o
        );
        return appendActivity(
          { ...prev, salesOrders, workOrders: [newWo, ...prev.workOrders] },
          {
            module: 'production_planning',
            action: 'Production Plan Assigned',
            details: `${order.orderNumber} (${order.productName} · ${order.quantity.toLocaleString('en-IN')} qty) assigned as ${workOrderNumber} with ${stages.length} stages on ${plan.line}.`,
            severity: 'success',
            refCode: workOrderNumber,
          }
        );
      });
      pushToast('Production plan created', `${workOrderNumber} assigned with ${stages.length} stages.`);
      return newWo;
    },
    [appendActivity, db.salesOrders, db.workOrders, pushToast, user?.name]
  );

  const updateWorkOrderStage: ERPContextValue['updateWorkOrderStage'] = useCallback(
    (workOrderId, stageId, update) => {
      const targetWo = db.workOrders.find((w) => w.id === workOrderId);
      if (!targetWo) return { ok: false, error: 'Work order not found.' };
      const stageIdx = targetWo.stages.findIndex((s) => s.id === stageId);
      if (stageIdx < 0) return { ok: false, error: 'Production stage not found.' };

      const prevStage = stageIdx > 0 ? targetWo.stages[stageIdx - 1] : undefined;
      const maxAllowedInput = prevStage ? prevStage.producedQty : targetWo.targetQty;

      const check = validateStageQuantities(
        update.inputQty,
        update.producedQty,
        update.rejectedQty,
        update.wastageQty,
        maxAllowedInput,
        prevStage?.name
      );
      if (!check.valid) {
        return { ok: false, error: check.error };
      }

      const nowIso = new Date().toISOString();
      const stageName = targetWo.stages[stageIdx].name;

      setDb((prev) => {
        const workOrders = prev.workOrders.map((wo) => {
          if (wo.id !== workOrderId) return wo;
          const nextStages = wo.stages.map((s) => ({ ...s, logs: [...s.logs] }));
          const current = nextStages[stageIdx];
          const logEntry: StageUpdateLog = {
            id: generateId('slog'),
            timestamp: nowIso,
            operatorName: user?.name ?? current.assignedOperator,
            actorRole: user?.role ?? 'production_operator',
            inputQty: update.inputQty,
            producedQty: update.producedQty,
            rejectedQty: update.rejectedQty,
            wastageQty: update.wastageQty,
            pendingQty: check.pendingQty,
            status: update.status,
            remarks: update.remarks.trim(),
          };
          current.inputQty = update.inputQty;
          current.producedQty = update.producedQty;
          current.rejectedQty = update.rejectedQty;
          current.wastageQty = update.wastageQty;
          current.pendingQty = check.pendingQty;
          current.status = update.status;
          current.remarks = update.remarks.trim();
          current.startedAt = current.startedAt ?? nowIso;
          current.updatedAt = nowIso;
          if (update.status === 'completed') {
            current.completedAt = nowIso;
          }
          current.logs = [logEntry, ...current.logs];

          // Cascade good producedQty into the next stage's inputQty automatically
          if (stageIdx < nextStages.length - 1) {
            const nxt = nextStages[stageIdx + 1];
            const prevNextInput = nxt.inputQty;
            nxt.inputQty = update.producedQty;
            nxt.pendingQty = Math.max(
              0,
              nxt.inputQty - nxt.producedQty - nxt.rejectedQty - nxt.wastageQty
            );
            if (prevNextInput !== nxt.inputQty && nxt.status === 'pending') {
              nxt.updatedAt = nowIso;
            }
          }

          // Recompute WorkOrder aggregate stats from stages
          const totalLoss = nextStages.reduce((sum, st) => sum + st.rejectedQty + st.wastageQty, 0);
          const allDone = nextStages.length > 0 && nextStages.every((st) => st.status === 'completed');
          const anyHold = nextStages.some((st) => st.status === 'on_hold');
          const finalStage = nextStages[nextStages.length - 1];
          const lastDoneOrActive = [...nextStages]
            .reverse()
            .find((st) => st.producedQty > 0);
          const furthestProduced = finalStage && finalStage.producedQty > 0
            ? finalStage.producedQty
            : (lastDoneOrActive?.producedQty ?? 0);
          const totalAttempted = nextStages[0]?.inputQty || wo.targetQty;
          const efficiency =
            totalAttempted > 0
              ? Math.max(50, Math.min(99, Math.round(((totalAttempted - totalLoss) / totalAttempted) * 100)))
              : wo.efficiency;

          return {
            ...wo,
            stages: nextStages,
            producedQty: allDone
              ? (finalStage && finalStage.producedQty > 0 ? finalStage.producedQty : wo.targetQty)
              : Math.min(wo.targetQty, furthestProduced),
            defectQty: totalLoss,
            efficiency,
            stage: allDone
              ? ('completed' as ProductionStage)
              : nextStages.some((s) => s.name.toLowerCase().includes('qc') && s.status === 'in_progress')
                ? ('qc_check' as ProductionStage)
                : ('assembly' as ProductionStage),
            status: allDone ? ('completed' as WorkOrder['status']) : anyHold ? ('paused' as WorkOrder['status']) : ('active' as WorkOrder['status']),
          };
        });

        const updatedWo = workOrders.find((w) => w.id === workOrderId);
        const isAllDone = updatedWo?.status === 'completed';

        const salesOrders = prev.salesOrders.map((so) =>
          so.id === targetWo.salesOrderId
            ? {
                ...so,
                producedQuantity: updatedWo ? updatedWo.producedQty : so.producedQuantity,
                status: isAllDone
                  ? ('completed' as OrderStatus)
                  : updatedWo?.stage === 'qc_check'
                    ? ('quality_check' as OrderStatus)
                    : so.status === 'pending' || so.status === 'confirmed'
                      ? ('in_production' as OrderStatus)
                      : so.status,
              }
            : so
        );

        return appendActivity(
          { ...prev, workOrders, salesOrders },
          {
            module: 'production',
            action: `Stage Updated: ${stageName}`,
            details: `${targetWo.workOrderNumber} (${targetWo.salesOrderNumber}) · In: ${update.inputQty}, Prod: ${update.producedQty}, Rej: ${update.rejectedQty}, Waste: ${update.wastageQty}, Pend: ${check.pendingQty}${update.remarks ? ` — "${update.remarks}"` : ''}`,
            severity:
              update.status === 'on_hold' || update.rejectedQty + update.wastageQty > update.inputQty * 0.1
                ? 'critical'
                : update.status === 'completed'
                  ? 'success'
                  : 'normal',
            refCode: targetWo.workOrderNumber,
          }
        );
      });

      pushToast(
        `${stageName} updated`,
        `Produced ${update.producedQty.toLocaleString('en-IN')} · Pending ${check.pendingQty.toLocaleString('en-IN')}.`,
        update.status === 'on_hold' ? 'warning' : 'success'
      );
      return { ok: true };
    },
    [appendActivity, db.workOrders, pushToast, user?.name, user?.role]
  );

  const manageWorkOrderStages: ERPContextValue['manageWorkOrderStages'] = useCallback(
    (workOrderId, nextStages) => {
      setDb((prev) => {
        const target = prev.workOrders.find((w) => w.id === workOrderId);
        if (!target) return prev;
        const normalized = nextStages.map((s, idx) => ({
          ...s,
          sequence: idx + 1,
          pendingQty: Math.max(0, s.inputQty - s.producedQty - s.rejectedQty - s.wastageQty),
        }));
        const workOrders = prev.workOrders.map((w) =>
          w.id === workOrderId ? { ...w, stages: normalized } : w
        );
        return appendActivity(
          { ...prev, workOrders },
          {
            module: 'production_planning',
            action: 'Production Stages Updated',
            details: `${target.workOrderNumber} workflow updated (${normalized.length} stages) & operator assignments saved.`,
            severity: 'normal',
            refCode: target.workOrderNumber,
          }
        );
      });
      pushToast('Stages saved', 'Workflow & operator assignments persisted in LocalStorage.');
    },
    [appendActivity, pushToast]
  );

  const logProductionOutput = useCallback(
    (id: string, goodQty: number, defectQty: number) => {
      if (goodQty <= 0 && defectQty <= 0) return;
      setDb((prev) => {
        const target = prev.workOrders.find((w) => w.id === id);
        if (!target) return prev;
        const nextProduced = Math.min(target.targetQty, target.producedQty + Math.max(0, goodQty));
        const nextDefects = target.defectQty + Math.max(0, defectQty);
        const totalAttempted = nextProduced + nextDefects;
        const yieldPct = totalAttempted > 0 ? Math.round((nextProduced / totalAttempted) * 100) : 95;
        const isDone = nextProduced >= target.targetQty;

        const workOrders = prev.workOrders.map((w) =>
          w.id === id
            ? {
                ...w,
                producedQty: nextProduced,
                defectQty: nextDefects,
                efficiency: Math.max(60, Math.min(99, yieldPct)),
                stage: isDone ? ('completed' as ProductionStage) : w.stage === 'queued' ? ('cutting' as ProductionStage) : w.stage,
                status: isDone ? ('completed' as WorkOrder['status']) : w.status === 'paused' ? ('active' as WorkOrder['status']) : w.status,
              }
            : w
        );

        // Keep linked sales order produced quantity synchronized
        const salesOrders = prev.salesOrders.map((so) =>
          so.id === target.salesOrderId
            ? {
                ...so,
                producedQuantity: Math.min(so.quantity, nextProduced),
                status: isDone ? ('completed' as OrderStatus) : so.status === 'confirmed' || so.status === 'pending' ? ('in_production' as OrderStatus) : so.status,
              }
            : so
        );

        // Update latest day production trend bar
        const productionTrend = prev.productionTrend.map((pt, idx, arr) =>
          idx === arr.length - 1
            ? {
                ...pt,
                actual: pt.actual + Math.max(0, goodQty),
                defects: pt.defects + Math.max(0, defectQty),
                shiftA: pt.shiftA + Math.max(0, goodQty),
              }
            : pt
        );

        return appendActivity(
          { ...prev, workOrders, salesOrders, productionTrend },
          {
            module: 'production',
            action: isDone ? 'Work Order Completed' : 'Production Output Logged',
            details: `+${goodQty} good / +${defectQty} defect units on ${target.line} (${target.productName}).`,
            severity: defectQty >= 10 ? 'critical' : 'success',
            refCode: target.workOrderNumber,
          }
        );
      });
      pushToast(
        'Output logged',
        `+${goodQty} produced${defectQty > 0 ? `, ${defectQty} defects flagged` : ''}.`,
        defectQty >= 10 ? 'warning' : 'success'
      );
    },
    [appendActivity, pushToast]
  );

  const advanceWorkOrderStage = useCallback(
    (id: string, nextStage?: ProductionStage) => {
      setDb((prev) => {
        const target = prev.workOrders.find((w) => w.id === id);
        if (!target) return prev;
        const currentIdx = STAGE_SEQUENCE.indexOf(target.stage);
        const resolvedStage =
          nextStage ?? STAGE_SEQUENCE[Math.min(STAGE_SEQUENCE.length - 1, currentIdx + 1)];
        const isCompleted = resolvedStage === 'completed';

        const workOrders = prev.workOrders.map((w) =>
          w.id === id
            ? {
                ...w,
                stage: resolvedStage,
                status: isCompleted ? ('completed' as WorkOrder['status']) : ('active' as WorkOrder['status']),
                producedQty: isCompleted ? w.targetQty : w.producedQty,
              }
            : w
        );

        const salesOrders = prev.salesOrders.map((so) =>
          so.id === target.salesOrderId
            ? {
                ...so,
                status:
                  resolvedStage === 'qc_check'
                    ? ('quality_check' as OrderStatus)
                    : isCompleted
                      ? ('completed' as OrderStatus)
                      : ('in_production' as OrderStatus),
                producedQuantity: isCompleted ? so.quantity : so.producedQuantity,
              }
            : so
        );

        return appendActivity(
          { ...prev, workOrders, salesOrders },
          {
            module: 'production',
            action: 'Stage Advanced',
            details: `${target.workOrderNumber} moved to ${getStageLabel(resolvedStage)}.`,
            severity: isCompleted ? 'success' : 'normal',
            refCode: target.workOrderNumber,
          }
        );
      });
      pushToast('Stage updated', 'Work order progressed cleanly.');
    },
    [appendActivity, pushToast]
  );

  const toggleWorkOrderStatus = useCallback(
    (id: string, status: WorkOrder['status']) => {
      setDb((prev) => {
        const target = prev.workOrders.find((w) => w.id === id);
        if (!target) return prev;
        const workOrders = prev.workOrders.map((w) => (w.id === id ? { ...w, status } : w));
        return appendActivity(
          { ...prev, workOrders },
          {
            module: 'production',
            action: `Work Order ${status.toUpperCase()}`,
            details: `${target.workOrderNumber} status switched to ${status}.`,
            severity: status === 'delayed' ? 'critical' : status === 'paused' ? 'warning' : 'normal',
            refCode: target.workOrderNumber,
          }
        );
      });
      pushToast('Work order status changed', `Marked as ${status}.`, status === 'delayed' ? 'error' : 'info');
    },
    [appendActivity, pushToast]
  );

  // --- Inventory ---
  const adjustInventoryStock = useCallback(
    (id: string, delta: number, note?: string) => {
      setDb((prev) => {
        const target = prev.inventory.find((i) => i.id === id);
        if (!target) return prev;
        const nextStock = Math.max(0, target.currentStock + delta);
        const inventory = prev.inventory.map((i) =>
          i.id === id
            ? {
                ...i,
                currentStock: nextStock,
                lastRestocked: delta > 0 ? new Date().toISOString().slice(0, 10) : i.lastRestocked,
              }
            : i
        );
        const isLow = nextStock < target.minThreshold;
        return appendActivity(
          { ...prev, inventory },
          {
            module: 'inventory',
            action: delta >= 0 ? 'Material Restocked' : 'Material Issued',
            details: `${delta >= 0 ? '+' : ''}${delta} ${target.unit} · ${target.name} (now ${nextStock} ${target.unit})${note ? ` — ${note}` : ''}`,
            severity: isLow ? 'warning' : 'success',
            refCode: target.sku,
          }
        );
      });
      pushToast('Inventory updated', `${delta >= 0 ? 'Added' : 'Issued'} ${Math.abs(delta)} units.`);
    },
    [appendActivity, pushToast]
  );

  const addInventoryItem: ERPContextValue['addInventoryItem'] = useCallback(
    (item) => {
      const newItem: InventoryItem = {
        ...item,
        id: generateId('inv'),
        lastRestocked: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) =>
        appendActivity(
          { ...prev, inventory: [newItem, ...prev.inventory] },
          {
            module: 'inventory',
            action: 'New SKU Added',
            details: `${newItem.name} (${newItem.currentStock} ${newItem.unit}) stored at ${newItem.warehouseBin}.`,
            severity: 'normal',
            refCode: newItem.sku,
          }
        )
      );
      pushToast('Inventory SKU added', `${newItem.sku} saved.`);
    },
    [appendActivity, pushToast]
  );

  // --- Quality Control ---
  const addInspection: ERPContextValue['addInspection'] = useCallback(
    (inspection) => {
      const inspectionCode = `QC-${4401 + db.inspections.length + 1}`;
      const newInsp: QualityInspection = {
        ...inspection,
        id: generateId('qc'),
        inspectionCode,
        date: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) =>
        appendActivity(
          { ...prev, inspections: [newInsp, ...prev.inspections] },
          {
            module: 'quality_control',
            action: 'Inspection Recorded',
            details: `${newInsp.passedQty}/${newInsp.inspectedQty} passed on ${newInsp.workOrderNumber}.`,
            severity: newInsp.status === 'rejected' || newInsp.status === 'rework' ? 'critical' : 'success',
            refCode: inspectionCode,
          }
        )
      );
      pushToast('QC record logged', `${inspectionCode} added.`);
    },
    [appendActivity, db.inspections.length, pushToast]
  );

  const updateInspectionStatus = useCallback(
    (id: string, status: QCStatus, remarks?: string) => {
      setDb((prev) => {
        const target = prev.inspections.find((q) => q.id === id);
        if (!target) return prev;
        const inspections = prev.inspections.map((q) =>
          q.id === id ? { ...q, status, remarks: remarks ?? q.remarks } : q
        );
        return appendActivity(
          { ...prev, inspections },
          {
            module: 'quality_control',
            action: `QC Disposition: ${status.toUpperCase()}`,
            details: `${target.inspectionCode} for ${target.productName} marked ${status}.`,
            severity: status === 'passed' ? 'success' : status === 'pending' ? 'normal' : 'critical',
            refCode: target.inspectionCode,
          }
        );
      });
      pushToast('QC status updated', `Marked as ${status}.`, status === 'rejected' ? 'error' : 'success');
    },
    [appendActivity, pushToast]
  );

  // --- Billing & Invoices ---
  const createInvoiceFromOrder = useCallback(
    (salesOrderId: string, customerGstin: string) => {
      setDb((prev) => {
        const order = prev.salesOrders.find((o) => o.id === salesOrderId);
        if (!order) return prev;
        const rate = prev.settings.gstRatePercent / 100;
        const subtotal = order.totalAmount;
        const gstAmount = Math.round(subtotal * rate);
        const seq = 811 + prev.invoices.length + 1;
        const invoiceNumber = `INV/26-27/0${seq}`;
        const newInv: Invoice = {
          id: generateId('inv-b'),
          invoiceNumber,
          salesOrderId: order.id,
          salesOrderNumber: order.orderNumber,
          customerName: order.customerName,
          customerGstin: customerGstin || '27AABCU9603R1ZM',
          subtotal,
          gstAmount,
          totalAmount: subtotal + gstAmount,
          issuedDate: new Date().toISOString().slice(0, 10),
          dueDate: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
          status: 'issued',
        };
        return appendActivity(
          { ...prev, invoices: [newInv, ...prev.invoices] },
          {
            module: 'billing',
            action: 'GST Invoice Generated',
            details: `${invoiceNumber} issued to ${order.customerName} for ₹${newInv.totalAmount.toLocaleString('en-IN')}.`,
            severity: 'success',
            refCode: invoiceNumber,
          }
        );
      });
      pushToast('Invoice generated', 'GST 18% calculated & saved.');
    },
    [appendActivity, pushToast]
  );

  const updateInvoiceStatus = useCallback(
    (id: string, status: InvoiceStatus, paymentMode?: Invoice['paymentMode']) => {
      setDb((prev) => {
        const target = prev.invoices.find((inv) => inv.id === id);
        if (!target) return prev;
        const invoices = prev.invoices.map((inv) =>
          inv.id === id
            ? {
                ...inv,
                status,
                paidDate: status === 'paid' ? new Date().toISOString().slice(0, 10) : inv.paidDate,
                paymentMode: paymentMode ?? inv.paymentMode ?? (status === 'paid' ? 'NEFT/RTGS' : undefined),
              }
            : inv
        );
        return appendActivity(
          { ...prev, invoices },
          {
            module: 'billing',
            action: status === 'paid' ? 'Payment Reconciled' : `Invoice ${status.toUpperCase()}`,
            details: `${target.invoiceNumber} (${target.customerName}) updated to ${status}.`,
            severity: status === 'paid' ? 'success' : status === 'overdue' ? 'critical' : 'normal',
            refCode: target.invoiceNumber,
          }
        );
      });
      pushToast('Invoice updated', `Status changed to ${status}.`, status === 'overdue' ? 'error' : 'success');
    },
    [appendActivity, pushToast]
  );

  const finalizeProductionOrder = useCallback(
    (salesOrderId: string, readyQty: number) => {
      setDb((prev) => {
        const order = prev.salesOrders.find((o) => o.id === salesOrderId);
        if (!order) return prev;
        const clamped = Math.max(0, Math.min(order.quantity, readyQty));
        const isComplete = clamped >= order.quantity;
        const salesOrders = prev.salesOrders.map((o) =>
          o.id === salesOrderId
            ? {
                ...o,
                producedQuantity: clamped,
                status: isComplete ? ('completed' as OrderStatus) : o.status,
              }
            : o
        );
        const workOrders = prev.workOrders.map((w) =>
          w.salesOrderId === salesOrderId
            ? {
                ...w,
                producedQty: clamped,
                status: isComplete ? ('completed' as WorkOrder['status']) : w.status,
                stage: isComplete ? ('completed' as ProductionStage) : w.stage,
              }
            : w
        );
        return appendActivity(
          { ...prev, salesOrders, workOrders },
          {
            module: 'final_production',
            action: isComplete ? 'Order Finalized & Ready for Billing' : 'Final Ready Qty Updated',
            details: `${order.orderNumber} (${order.productName}) finalized at ${clamped.toLocaleString('en-IN')} / ${order.quantity.toLocaleString('en-IN')} units.`,
            severity: 'success',
            refCode: order.orderNumber,
          }
        );
      });
      pushToast('Final production updated', 'Order readiness synced to Sales Orders & Tally Billing.');
    },
    [appendActivity, pushToast]
  );

  const transferOrderToTallyDemo: ERPContextValue['transferOrderToTallyDemo'] = useCallback(
    (salesOrderId, payload) => {
      const order = db.salesOrders.find((o) => o.id === salesOrderId);
      if (!order) return null;
      const seq = 811 + db.tallyTransfers.length + 1;
      const voucherNumber = `TALLY-SIM-26-0${seq}`;
      const subtotal = Math.round(payload.finalQuantity * order.unitPrice);
      const gstAmount = Math.round(subtotal * (db.settings.gstRatePercent / 100));
      const totalAmount = subtotal + gstAmount;
      const record: TallyTransferRecord = {
        id: generateId('tt'),
        voucherNumber,
        salesOrderId: order.id,
        salesOrderNumber: order.orderNumber,
        customerName: order.customerName,
        customerGstin: payload.customerGstin.trim() || '27AABCU9603R1ZM',
        productName: order.productName,
        finalQuantity: payload.finalQuantity,
        subtotal,
        gstAmount,
        totalAmount,
        transferredAt: new Date().toISOString(),
        transferredBy: user?.name ?? 'Accountant',
        status: 'transferred_demo',
        voucherType: 'Sales Voucher (Simulated)',
        notes: payload.notes?.trim() || 'Simulated Tally voucher stored in LocalStorage.',
      };

      setDb((prev) => {
        // Also ensure an invoice exists for this order
        const hasInvoice = prev.invoices.some((i) => i.salesOrderId === order.id);
        const invoices = hasInvoice
          ? prev.invoices.map((i) =>
              i.salesOrderId === order.id && i.status === 'draft'
                ? { ...i, status: 'issued' as InvoiceStatus, subtotal, gstAmount, totalAmount }
                : i
            )
          : [
              {
                id: generateId('inv-b'),
                invoiceNumber: `INV/26-27/0${811 + prev.invoices.length + 1}`,
                salesOrderId: order.id,
                salesOrderNumber: order.orderNumber,
                customerName: order.customerName,
                customerGstin: record.customerGstin,
                subtotal,
                gstAmount,
                totalAmount,
                issuedDate: new Date().toISOString().slice(0, 10),
                dueDate: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
                status: 'issued' as InvoiceStatus,
              },
              ...prev.invoices,
            ];

        return appendActivity(
          {
            ...prev,
            invoices,
            tallyTransfers: [record, ...prev.tallyTransfers],
          },
          {
            module: 'tally_integration',
            action: 'Simulated Tally Transfer',
            details: `${voucherNumber} · ${order.orderNumber} (${order.customerName}) queued in simulated transfer history for ₹${totalAmount.toLocaleString('en-IN')}.`,
            severity: 'success',
            refCode: voucherNumber,
          }
        );
      });

      pushToast(
        'Tally Transfer Complete (Simulated)',
        `${voucherNumber} saved locally (simulation only).`
      );
      return record;
    },
    [appendActivity, db.salesOrders, db.settings.gstRatePercent, db.tallyTransfers.length, pushToast, user?.name]
  );

  // --- Settings ---
  const updateSettings = useCallback(
    (patch: Partial<PlantSettings>) => {
      setDb((prev) =>
        appendActivity(
          { ...prev, settings: { ...prev.settings, ...patch } },
          {
            module: 'settings',
            action: 'Plant Settings Updated',
            details: 'Updated manufacturing configuration persisted in LocalStorage.',
            severity: 'normal',
          }
        )
      );
      pushToast('Settings saved', 'Configuration synced to LocalStorage.');
    },
    [appendActivity, pushToast]
  );

  const resetAllData = useCallback(() => {
    const fresh = resetDatabase();
    setDb(fresh);
    pushToast('Default data restored', 'LocalStorage reset to default A-SHOP INDIA dataset.', 'info');
  }, [pushToast]);

  const importDatabase = useCallback(
    (incoming: ERPDatabase) => {
      if (!incoming || !Array.isArray(incoming.salesOrders) || !Array.isArray(incoming.workOrders)) {
        return { ok: false, error: 'Invalid ERP backup JSON format.' };
      }
      setDb({ ...incoming, lastUpdated: new Date().toISOString() });
      pushToast('Backup imported', 'ERP data restored from JSON file.');
      return { ok: true };
    },
    [pushToast]
  );

  const lowStockItems = useMemo(
    () => db.inventory.filter((item) => item.currentStock < item.minThreshold),
    [db.inventory]
  );

  const delayedOrders = useMemo(
    () => db.salesOrders.filter((o) => o.status === 'delayed'),
    [db.salesOrders]
  );

  const overdueInvoices = useMemo(
    () => db.invoices.filter((i) => i.status === 'overdue'),
    [db.invoices]
  );

  const criticalAlertCount = lowStockItems.length + delayedOrders.length + overdueInvoices.length;

  const value: ERPContextValue = {
    db,
    user,
    activeSection,
    globalSearch,
    toasts,
    setActiveSection,
    setGlobalSearch,
    loginWithRole,
    loginWithCredentials,
    switchRole,
    logout,
    dismissToast,
    pushToast,
    addSalesOrder,
    updateSalesOrderStatus,
    updateSalesOrder,
    deleteSalesOrder,
    sendOrderToProduction,
    addWorkOrder,
    assignSalesOrderWithPlan,
    updateWorkOrderStage,
    manageWorkOrderStages,
    logProductionOutput,
    advanceWorkOrderStage,
    toggleWorkOrderStatus,
    adjustInventoryStock,
    addInventoryItem,
    addInspection,
    updateInspectionStatus,
    createInvoiceFromOrder,
    updateInvoiceStatus,
    finalizeProductionOrder,
    transferOrderToTallyDemo,
    updateSettings,
    resetAllData,
    importDatabase,
    lowStockItems,
    delayedOrders,
    overdueInvoices,
    criticalAlertCount,
  };

  return <ERPContext.Provider value={value}>{children}</ERPContext.Provider>;
}

export function useERP(): ERPContextValue {
  const ctx = useContext(ERPContext);
  if (!ctx) throw new Error('useERP must be used within ERPProvider');
  return ctx;
}
