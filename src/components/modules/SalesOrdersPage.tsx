import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  Factory,
  Layers,
  Palette,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import {
  OrderStatus,
  Priority,
  PRODUCT_CATALOG,
  PRODUCT_TYPES,
  ProductType,
  SalesOrder,
} from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  CardBackdrop,
  CustomDropdown,
  EmptyState,
  Input,
  MetricTile,
  Modal,
  ProductBadgeIcon,
  Select,
  Textarea,
} from '../ui';
import {
  exportToCSV,
  formatINR,
  formatNumber,
  formatShortDate,
  getOrderStatusLabel,
  getStageLabel,
} from '../../utils/format';
import { orderStatusTone, priorityTone, stageTone } from '../../utils/badges';

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'in_production',
  'quality_check',
  'completed',
  'delayed',
];

interface OrderFormState {
  orderNumber: string;
  customerName: string;
  contact: string;
  customerCity: string;
  productName: ProductType;
  productSku: string;
  specifications: string;
  designDetails: string;
  quantity: number;
  unitPrice: number;
  orderDate: string;
  dueDate: string;
  priority: Priority;
  status: OrderStatus;
  notes: string;
  sendToProduction: boolean;
}

function getNextOrderNumber(orders: SalesOrder[]): string {
  const maxNum = orders.reduce((max, o) => {
    const match = o.orderNumber.match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1040);
  return `SO-2026-${maxNum + 1}`;
}

function createInitialFormState(orders: SalesOrder[]): OrderFormState {
  const nextId = getNextOrderNumber(orders);
  const seq = nextId.match(/(\d+)$/)?.[1] ?? '1050';
  const defaultProduct: ProductType = 'PU Labels';
  const meta = PRODUCT_CATALOG[defaultProduct];
  return {
    orderNumber: nextId,
    customerName: '',
    contact: '',
    customerCity: 'Mumbai',
    productName: defaultProduct,
    productSku: `${meta.skuPrefix}-${seq.slice(-3)}`,
    specifications: '',
    designDetails: '',
    quantity: 2500,
    unitPrice: meta.defaultUnitPrice,
    orderDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 10 * 86400 * 1000).toISOString().slice(0, 10),
    priority: 'medium',
    status: 'pending',
    notes: '',
    sendToProduction: true,
  };
}

export function SalesOrdersPage() {
  const {
    db,
    user,
    globalSearch,
    setActiveSection,
    addSalesOrder,
    updateSalesOrder,
    updateSalesOrderStatus,
    deleteSalesOrder,
    sendOrderToProduction,
  } = useERP();

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [planFilter, setPlanFilter] = useState<'all' | 'scheduled' | 'unscheduled'>('all');

  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [form, setForm] = useState<OrderFormState>(() => createInitialFormState(db.salesOrders));
  const [formError, setFormError] = useState('');

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SalesOrder | null>(null);

  // Role permissions: Admin has full access to all modules; Sales Executive manages sales orders.
  const isSalesExec = user?.role === 'sales_executive';
  const isAdmin = user?.role === 'admin';
  const isProdManager = user?.role === 'production_manager';
  const canCreateOrEdit = isAdmin || isSalesExec;
  const canDelete = isAdmin || isSalesExec;
  const canSendToProduction = isAdmin || isSalesExec || isProdManager;
  const canChangeStatus = isAdmin || isSalesExec || isProdManager;

  // Map linked work orders by salesOrderId for instant O(1) lookup
  const workOrderBySalesId = useMemo(() => {
    const map = new Map<string, (typeof db.workOrders)[number]>();
    db.workOrders.forEach((w) => map.set(w.salesOrderId, w));
    return map;
  }, [db.workOrders]);

  const selectedOrder = useMemo(
    () => db.salesOrders.find((o) => o.id === selectedOrderId) ?? null,
    [db.salesOrders, selectedOrderId]
  );

  const query = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    return db.salesOrders.filter((o) => {
      const hasPlan = workOrderBySalesId.has(o.id);
      const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
      const matchesProduct = productFilter === 'all' || o.productName === productFilter;
      const matchesPlan =
        planFilter === 'all' ||
        (planFilter === 'scheduled' && hasPlan) ||
        (planFilter === 'unscheduled' && !hasPlan);
      const matchesQuery =
        !query ||
        o.orderNumber.toLowerCase().includes(query) ||
        o.customerName.toLowerCase().includes(query) ||
        o.contact.toLowerCase().includes(query) ||
        o.productName.toLowerCase().includes(query) ||
        o.productSku.toLowerCase().includes(query) ||
        o.specifications.toLowerCase().includes(query) ||
        o.designDetails.toLowerCase().includes(query) ||
        o.customerCity.toLowerCase().includes(query);
      return matchesStatus && matchesProduct && matchesPlan && matchesQuery;
    });
  }, [db.salesOrders, statusFilter, productFilter, planFilter, query, workOrderBySalesId]);

  const summary = useMemo(() => {
    const value = filteredOrders.reduce((s, o) => s + o.totalAmount, 0);
    const units = filteredOrders.reduce((s, o) => s + o.quantity, 0);
    const scheduled = filteredOrders.filter((o) => workOrderBySalesId.has(o.id)).length;
    const delayed = filteredOrders.filter((o) => o.status === 'delayed').length;
    return { count: filteredOrders.length, value, units, scheduled, delayed };
  }, [filteredOrders, workOrderBySalesId]);

  const hasActiveFilters =
    Boolean(localSearch) ||
    statusFilter !== 'all' ||
    productFilter !== 'all' ||
    planFilter !== 'all';

  const openCreateModal = () => {
    setForm(createInitialFormState(db.salesOrders));
    setEditingOrder(null);
    setFormError('');
    setFormMode('create');
  };

  const openEditModal = (order: SalesOrder) => {
    setForm({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      contact: order.contact,
      customerCity: order.customerCity,
      productName: order.productName,
      productSku: order.productSku,
      specifications: order.specifications,
      designDetails: order.designDetails,
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      orderDate: order.orderDate,
      dueDate: order.dueDate,
      priority: order.priority,
      status: order.status,
      notes: order.notes ?? '',
      sendToProduction: workOrderBySalesId.has(order.id),
    });
    setEditingOrder(order);
    setFormError('');
    setFormMode('edit');
  };

  const handleProductChange = (nextProduct: ProductType) => {
    const meta = PRODUCT_CATALOG[nextProduct];
    const seq = form.orderNumber.match(/(\d+)$/)?.[1]?.slice(-3) ?? '101';
    setForm((prev) => ({
      ...prev,
      productName: nextProduct,
      productSku: `${meta.skuPrefix}-${seq}`,
      unitPrice: formMode === 'create' ? meta.defaultUnitPrice : prev.unitPrice,
    }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.orderNumber.trim()) {
      setFormError('Order ID is required.');
      return;
    }
    if (!form.customerName.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (!form.contact.trim()) {
      setFormError('Customer contact details (phone or email) are required.');
      return;
    }
    if (!form.specifications.trim()) {
      setFormError('Please enter product specifications.');
      return;
    }
    if (!form.designDetails.trim()) {
      setFormError('Please enter design details or artwork reference.');
      return;
    }
    if (Number(form.quantity) < 1) {
      setFormError('Order quantity must be at least 1.');
      return;
    }
    if (form.dueDate < form.orderDate) {
      setFormError('Delivery date cannot be earlier than the order date.');
      return;
    }

    if (formMode === 'create') {
      const duplicate = db.salesOrders.some(
        (o) => o.orderNumber.toLowerCase() === form.orderNumber.trim().toLowerCase()
      );
      if (duplicate) {
        setFormError(`Order ID "${form.orderNumber.trim()}" already exists.`);
        return;
      }
      addSalesOrder(
        {
          orderNumber: form.orderNumber.trim(),
          customerName: form.customerName.trim(),
          contact: form.contact.trim(),
          customerCity: form.customerCity.trim() || 'Mumbai',
          productName: form.productName,
          productSku: form.productSku.trim() || `${PRODUCT_CATALOG[form.productName].skuPrefix}-001`,
          specifications: form.specifications.trim(),
          designDetails: form.designDetails.trim(),
          category: form.productName,
          quantity: Math.max(1, Number(form.quantity)),
          unitPrice: Math.max(1, Number(form.unitPrice)),
          orderDate: form.orderDate,
          dueDate: form.dueDate,
          priority: form.priority,
          status: form.status,
          assignedTo: user?.name ?? 'Priya Deshmukh',
          notes: form.notes.trim() || undefined,
        },
        { sendToProduction: form.sendToProduction }
      );
    } else if (formMode === 'edit' && editingOrder) {
      updateSalesOrder(editingOrder.id, {
        orderNumber: form.orderNumber.trim(),
        customerName: form.customerName.trim(),
        contact: form.contact.trim(),
        customerCity: form.customerCity.trim() || 'Mumbai',
        productName: form.productName,
        productSku: form.productSku.trim(),
        specifications: form.specifications.trim(),
        designDetails: form.designDetails.trim(),
        category: form.productName,
        quantity: Math.max(1, Number(form.quantity)),
        unitPrice: Math.max(1, Number(form.unitPrice)),
        orderDate: form.orderDate,
        dueDate: form.dueDate,
        priority: form.priority,
        status: form.status,
        notes: form.notes.trim() || undefined,
      });
    }

    setFormMode(null);
    setEditingOrder(null);
  };

  const handleExport = () => {
    const rows = filteredOrders.map((o) => ({
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      contact: o.contact,
      customerCity: o.customerCity,
      productName: o.productName,
      specifications: o.specifications,
      designDetails: o.designDetails,
      quantity: o.quantity,
      producedQuantity: o.producedQuantity,
      totalAmount: o.totalAmount,
      orderDate: o.orderDate,
      dueDate: o.dueDate,
      status: o.status,
      linkedWorkOrder: workOrderBySalesId.get(o.id)?.workOrderNumber ?? 'Unscheduled',
    }));
    exportToCSV(
      `a-shop-india-sales-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      rows,
      [
        { key: 'orderNumber', label: 'Order ID' },
        { key: 'customerName', label: 'Customer Name' },
        { key: 'contact', label: 'Contact' },
        { key: 'customerCity', label: 'City' },
        { key: 'productName', label: 'Product' },
        { key: 'specifications', label: 'Product Specifications' },
        { key: 'designDetails', label: 'Design Details' },
        { key: 'quantity', label: 'Order Quantity' },
        { key: 'producedQuantity', label: 'Produced Qty' },
        { key: 'totalAmount', label: 'Total Amount (INR)' },
        { key: 'orderDate', label: 'Order Date' },
        { key: 'dueDate', label: 'Delivery Date' },
        { key: 'status', label: 'Status' },
        { key: 'linkedWorkOrder', label: 'Production Plan WO' },
      ]
    );
  };

  const resetFilters = () => {
    setLocalSearch('');
    setStatusFilter('all');
    setProductFilter('all');
    setPlanFilter('all');
  };

  const selectedProductMeta = PRODUCT_CATALOG[form.productName];

  // Dedicated full-page New / Edit Order View (replaces cramped popup modal)
  if (formMode !== null) {
    const grandTotal = Math.max(0, Number(form.quantity) * Number(form.unitPrice));
    return (
      <div className="space-y-5 anim-rise">
        {/* Top Back Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => {
                setFormMode(null);
                setEditingOrder(null);
              }}
            >
              Back
            </Button>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                {formMode === 'edit'
                  ? `Edit Order · ${editingOrder?.orderNumber}`
                  : 'Create New Order'}
              </h2>
              <p className="text-xs text-[#86909C]">
                Fill in 3 simple steps below to save your order.
              </p>
            </div>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl bg-[#E0181B]/12 border border-[#E0181B]/45 px-4 py-3 text-xs font-medium text-[#FF6B6D]">
            {formError}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT: 3 Simple Clear Cards */}
          <div className="xl:col-span-8 space-y-5">
            {/* Step 1: Customer */}
            <Card>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="h-6 w-6 rounded-full bg-[#2FB463] text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                  Customer Details
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Customer / Company Name *"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="e.g. Raymond Apparel"
                />
                <Input
                  label="Phone or Email *"
                  required
                  value={form.contact}
                  onChange={(e) => setForm({ ...form, contact: e.target.value })}
                  placeholder="e.g. 98204 51230"
                  leftIcon={<Phone className="h-3.5 w-3.5" />}
                />
                <Input
                  label="City"
                  value={form.customerCity}
                  onChange={(e) => setForm({ ...form, customerCity: e.target.value })}
                  placeholder="e.g. Mumbai"
                />
                <Input
                  label="Order ID (Auto-generated)"
                  required
                  value={form.orderNumber}
                  onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                />
              </div>
            </Card>

            {/* Step 2: Product & Qty */}
            <Card>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="h-6 w-6 rounded-full bg-[#2FB463] text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                  Choose Product &amp; Quantity
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 mb-5">
                {PRODUCT_TYPES.map((prod) => {
                  const active = form.productName === prod;
                  return (
                    <button
                      key={prod}
                      type="button"
                      onClick={() => handleProductChange(prod)}
                      className={`group flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-[#2FB463]/14 border-[#2FB463] ring-1 ring-[#2FB463]/30'
                          : 'bg-[#121314] border-[#272C32] hover:border-[#39414B]'
                      }`}
                    >
                      <ProductBadgeIcon product={prod} />
                      <span className="text-xs font-semibold text-[#F2F4F6] leading-tight">
                        {prod}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Input
                  label={`Quantity (${selectedProductMeta.unitLabel}) *`}
                  type="number"
                  min={1}
                  required
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                />
                <Input
                  label="Price per Piece (₹) *"
                  type="number"
                  min={1}
                  step="0.5"
                  required
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })}
                />
                <Select
                  label="Priority"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Urgent</option>
                </Select>
                <Input
                  label="Order Date *"
                  type="date"
                  required
                  value={form.orderDate}
                  onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                />
                <Input
                  label="Delivery Date *"
                  type="date"
                  required
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
                {formMode === 'edit' && (
                  <Select
                    label="Status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as OrderStatus })}
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getOrderStatusLabel(st)}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            </Card>

            {/* Step 3: Size & Design */}
            <Card>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="h-6 w-6 rounded-full bg-[#2FB463] text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                  Size, Color &amp; Design
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Textarea
                  label="Size / Material Details *"
                  required
                  value={form.specifications}
                  onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                  placeholder="Example: 55 x 28 mm, Matte Tan PU Leather"
                />
                <Textarea
                  label="Design / Logo Details *"
                  required
                  value={form.designDetails}
                  onChange={(e) => setForm({ ...form, designDetails: e.target.value })}
                  placeholder="Example: Embossed brand logo, black color"
                />
              </div>
              <div className="mt-4">
                <Input
                  label="Extra Notes (Optional)"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Example: Pack 100 pcs per packet"
                />
              </div>
            </Card>
          </div>

          {/* RIGHT: Sticky Simple Order Summary */}
          <Card className="xl:col-span-4 xl:sticky xl:top-24 space-y-4">
            <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
              Order Summary
            </h3>

            <div className="rounded-xl bg-[#121314] border border-[#262B31] p-4 flex items-center gap-3">
              <ProductBadgeIcon product={form.productName} />
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#F2F4F6] truncate">{form.productName}</p>
                <p className="text-[11px] font-mono text-[#86909C]">{form.orderNumber}</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#86909C]">Customer</span>
                <span className="text-[#F2F4F6] font-semibold truncate">
                  {form.customerName || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#86909C]">Quantity</span>
                <span className="font-mono text-[#F2F4F6]">
                  {formatNumber(form.quantity)} {selectedProductMeta.unitLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#86909C]">Price per Piece</span>
                <span className="font-mono text-[#F2F4F6]">₹{form.unitPrice}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#86909C]">Delivery Date</span>
                <span className="font-mono text-[#F2F4F6]">
                  {formatShortDate(form.dueDate)}
                </span>
              </div>
              <div className="pt-3 border-t border-[#24282E] flex justify-between items-baseline">
                <span className="text-[#86909C] font-semibold">Total Amount</span>
                <span className="font-display text-2xl font-bold text-[#2FB463] tabular-nums">
                  {formatINR(grandTotal)}
                </span>
              </div>
            </div>

            {formMode === 'create' && (
              <label className="flex items-start gap-2.5 rounded-xl bg-[#2FB463]/10 border border-[#2FB463]/30 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.sendToProduction}
                  onChange={(e) => setForm({ ...form, sendToProduction: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[#2FB463] rounded cursor-pointer"
                />
                <span className="text-xs text-[#F2F4F6] font-medium leading-snug">
                  Also send this order to Production Planning
                </span>
              </label>
            )}

            <div className="space-y-2 pt-1">
              <Button type="submit" variant="primary" size="lg" className="w-full">
                {formMode === 'edit' ? 'Save Changes' : 'Save Order'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => {
                  setFormMode(null);
                  setEditingOrder(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </Card>
        </form>
      </div>
    );
  }

  // Dedicated Full-Page Order Details View (modern, airy, executive layout)
  if (selectedOrder) {
    const linkedWo = workOrderBySalesId.get(selectedOrder.id);
    const meta = PRODUCT_CATALOG[selectedOrder.productName];
    const doneQty = Math.min(
      selectedOrder.quantity,
      Math.max(selectedOrder.producedQuantity, linkedWo?.producedQty ?? 0)
    );
    const pct = Math.round((doneQty / Math.max(1, selectedOrder.quantity)) * 100);
    const r = 34;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    const ringColor = selectedOrder.status === 'delayed' ? '#E0181B' : '#2FB463';

    return (
      <div className="space-y-5 anim-rise">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setSelectedOrderId(null)}
            >
              Back
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-[#F2F4F6]">
                  {selectedOrder.orderNumber}
                </h2>
                <Badge tone={orderStatusTone(selectedOrder.status)} dot>
                  {getOrderStatusLabel(selectedOrder.status)}
                </Badge>
                <Badge tone={priorityTone(selectedOrder.priority)}>
                  {selectedOrder.priority} priority
                </Badge>
              </div>
              <p className="text-xs text-[#86909C] mt-0.5">
                {selectedOrder.customerName} · {selectedOrder.customerCity}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSendToProduction && !linkedWo && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Factory className="h-3.5 w-3.5 text-[#2FB463]" />}
                onClick={() => sendOrderToProduction(selectedOrder.id)}
              >
                Send to Production
              </Button>
            )}
            {canCreateOrEdit && (
              <Button
                variant="primary"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => {
                  const target = selectedOrder;
                  setSelectedOrderId(null);
                  openEditModal(target);
                }}
              >
                Edit Order
              </Button>
            )}
          </div>
        </div>

        {/* Hero Summary Banner with crisp real product photo */}
        <div className="group relative overflow-hidden rounded-2xl bg-[#17191B] border border-[#272C32] p-6 shadow-panel">
          <CardBackdrop
            kind="quantity"
            tone={selectedOrder.status === 'delayed' ? 'red' : 'green'}
          />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <ProductBadgeIcon product={selectedOrder.productName} size="lg" />
              <div className="min-w-0 kpi-text-strong">
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#86909C] font-bold">
                  {selectedOrder.productSku}
                </p>
                <p className="font-display text-2xl font-extrabold text-[#F2F4F6] mt-0.5">
                  {selectedOrder.productName}
                </p>
                <p className="text-xs font-semibold text-[#9AA4B0] mt-1">
                  {formatNumber(selectedOrder.quantity)} {meta.unitLabel} × ₹{selectedOrder.unitPrice} ={' '}
                  <span className="text-[#2FB463] font-mono font-bold">
                    {formatINR(selectedOrder.totalAmount)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6 shrink-0">
              <div className="text-left md:text-right text-xs space-y-1">
                <p className="text-[#86909C] flex md:justify-end items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Order: <span className="font-mono font-semibold text-[#F2F4F6]">{formatShortDate(selectedOrder.orderDate)}</span>
                </p>
                <p className="text-[#86909C] flex md:justify-end items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Delivery:{' '}
                  <span
                    className={`font-mono font-bold ${
                      selectedOrder.status === 'delayed' ? 'text-[#FF4D50]' : 'text-[#2FB463]'
                    }`}
                  >
                    {formatShortDate(selectedOrder.dueDate)}
                  </span>
                </p>
              </div>

              {/* Crisp Circular Completion Gauge */}
              <div className="relative h-20 w-20 shrink-0 rounded-full bg-[#17191B]/90 p-1 shadow-sm">
                <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
                  <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(128,128,128,0.2)" strokeWidth="7" />
                  <circle
                    cx="40"
                    cy="40"
                    r={r}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    className="transition-all duration-700"
                  />
                </svg>
                <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className="font-display text-sm font-extrabold text-[#F2F4F6]">{pct}%</span>
                  <span className="text-[8px] font-mono uppercase text-[#86909C] mt-0.5">Done</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Specs + Design + Production Stage Stepper */}
          <div className="lg:col-span-8 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#2FB463] font-bold flex items-center gap-1.5 mb-2.5">
                  <Layers className="h-3.5 w-3.5" />
                  Product Specifications
                </p>
                <p className="text-sm text-[#F2F4F6] leading-relaxed font-medium">
                  {selectedOrder.specifications}
                </p>
              </Card>

              <Card>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#2FB463] font-bold flex items-center gap-1.5 mb-2.5">
                  <Palette className="h-3.5 w-3.5" />
                  Design &amp; Artwork Details
                </p>
                <p className="text-sm text-[#F2F4F6] leading-relaxed font-medium">
                  {selectedOrder.designDetails}
                </p>
              </Card>
            </div>

            {/* Connected Production Planning Visual Stepper */}
            <Card accent={linkedWo ? 'green' : 'none'}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Factory className="h-4 w-4 text-[#2FB463]" />
                  <h3 className="font-display font-semibold text-sm text-[#F2F4F6]">
                    Connected Production Tracking
                  </h3>
                </div>
                {linkedWo ? (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2FB463] px-2.5 py-0.5 rounded-full bg-[#2FB463]/14 border border-[#2FB463]/35">
                      {linkedWo.workOrderNumber}
                    </span>
                    <Badge tone={stageTone(linkedWo.stage)} dot>
                      {getStageLabel(linkedWo.stage)}
                    </Badge>
                  </div>
                ) : (
                  <Badge tone="amber" dot>Not Planned Yet</Badge>
                )}
              </div>

              {linkedWo ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-[#121314] border border-[#252A30] p-3">
                      <p className="text-[10px] font-mono text-[#86909C]">Production Line</p>
                      <p className="text-[#F2F4F6] font-semibold mt-0.5 truncate">{linkedWo.line}</p>
                    </div>
                    <div className="rounded-xl bg-[#121314] border border-[#252A30] p-3">
                      <p className="text-[10px] font-mono text-[#86909C]">Machine</p>
                      <p className="text-[#F2F4F6] font-semibold mt-0.5 truncate">{linkedWo.machine}</p>
                    </div>
                    <div className="rounded-xl bg-[#121314] border border-[#252A30] p-3">
                      <p className="text-[10px] font-mono text-[#86909C]">Output</p>
                      <p className="font-mono font-bold text-[#2FB463] mt-0.5">
                        {formatNumber(doneQty)} / {formatNumber(linkedWo.targetQty)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#121314] border border-[#252A30] p-3">
                      <p className="text-[10px] font-mono text-[#86909C]">Shift</p>
                      <p className="text-[#F2F4F6] font-semibold mt-0.5">{linkedWo.shift}</p>
                    </div>
                  </div>

                  {/* Stage-by-stage visual cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
                    {linkedWo.stages.map((st) => {
                      const cls =
                        st.status === 'completed'
                          ? 'bg-[#2FB463]/12 border-[#2FB463]/45 text-[#2FB463]'
                          : st.status === 'on_hold'
                            ? 'bg-[#E0181B]/12 border-[#E0181B]/45 text-[#FF5A5D]'
                            : st.status === 'in_progress'
                              ? 'bg-[#3B82F6]/12 border-[#3B82F6]/45 text-[#3B82F6]'
                              : 'bg-[#121314] border-[#262B31] text-[#86909C]';
                      return (
                        <div key={st.id} className={`rounded-xl border p-3 ${cls}`}>
                          <p className="text-[10px] font-mono font-bold">Stage {st.sequence}</p>
                          <p className="text-xs font-semibold text-[#F2F4F6] mt-0.5 leading-snug">
                            {st.name}
                          </p>
                          <p className="text-[10px] font-mono mt-1.5 opacity-90">
                            {formatNumber(st.producedQty)} / {formatNumber(st.inputQty)}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#24282E]">
                    <span className="text-xs text-[#86909C] inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-[#2FB463]" />
                      Live synced with Production Floor
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedOrderId(null);
                        setActiveSection('production');
                      }}
                    >
                      Open Production Tracking
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#86909C]">
                  Default line ready: <strong className="text-[#F2F4F6]">{meta.defaultLine}</strong> ({meta.defaultMachine}).
                </p>
              )}
            </Card>
          </div>

          {/* RIGHT: Customer & Contact + Order Notes */}
          <div className="lg:col-span-4 space-y-5">
            <Card className="space-y-3">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] font-bold">
                Customer &amp; Contact
              </p>
              <div>
                <p className="font-display text-lg font-bold text-[#F2F4F6]">
                  {selectedOrder.customerName}
                </p>
                <p className="text-xs text-[#86909C] mt-0.5">{selectedOrder.customerCity}</p>
              </div>
              <div className="rounded-xl bg-[#121314] border border-[#252A30] p-3 flex items-center gap-2.5 text-xs text-[#F2F4F6]">
                <Phone className="h-4 w-4 text-[#2FB463] shrink-0" />
                <span className="truncate font-medium">{selectedOrder.contact}</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#24282E]">
                <span className="text-[#86909C]">Order Owner</span>
                <span className="text-[#F2F4F6] font-semibold">{selectedOrder.assignedTo}</span>
              </div>
            </Card>

            {selectedOrder.notes && (
              <Card>
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] font-bold mb-2">
                  Order Notes
                </p>
                <p className="text-xs text-[#C0C7D0] leading-relaxed">{selectedOrder.notes}</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <MetricTile label="Orders" value={summary.count} backdrop="orders" tone="green" />
        <MetricTile
          label="Total Value"
          value={formatINR(summary.value, true)}
          backdrop="billing"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile label="Order Qty" value={formatNumber(summary.units)} backdrop="quantity" tone="green" />
        <MetricTile
          label="In Production Plan"
          value={
            <>
              {summary.scheduled}{' '}
              <span className="text-xs font-mono text-[#6E7781] font-normal">/ {summary.count}</span>
            </>
          }
          backdrop="planning"
          tone="green"
          valueClassName="!text-[#43D67B]"
        />
        <MetricTile
          label="Delayed"
          value={summary.delayed}
          backdrop="pending"
          tone={summary.delayed > 0 ? 'red' : 'green'}
          valueClassName={summary.delayed > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Search & Filter Card — Clean, Modern & Easy to Scan */}
      <Card>
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <Input
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search by Order ID, customer or product..."
                leftIcon={<Search className="h-4 w-4 text-[#2FB463]" />}
                className="rounded-xl"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter by product"
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
              >
                <option value="all">All Products (7)</option>
                {PRODUCT_TYPES.map((prod) => (
                  <option key={prod} value={prod}>
                    {prod}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Select
                aria-label="Filter by production link"
                value={planFilter}
                onChange={(e) =>
                  setPlanFilter(e.target.value as 'all' | 'scheduled' | 'unscheduled')
                }
              >
                <option value="all">All Orders</option>
                <option value="scheduled">Planned</option>
                <option value="unscheduled">Unplanned</option>
              </Select>
            </div>
            <div className="md:col-span-2 flex items-center">
              {hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="md"
                  className="w-full rounded-xl h-10"
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={resetFilters}
                >
                  Reset
                </Button>
              ) : (
                <div className="w-full h-10 rounded-xl bg-[#2FB463]/10 border border-[#2FB463]/30 px-3 flex items-center justify-center text-xs font-mono font-semibold text-[#2FB463]">
                  {filteredOrders.length} Orders
                </div>
              )}
            </div>
          </div>

          {/* Clean Status Filter Chips + Export CSV / New Order Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#23272D]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] mr-1 font-semibold">
                Status
              </span>
              {['all', ...ALL_STATUSES].map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#2FB463] border-[#2FB463] text-white shadow-[0_4px_12px_-4px_rgba(47,180,99,0.7)]'
                        : 'bg-[#121314] border-[#272C32] text-[#86909C] hover:text-[#F2F4F6] hover:border-[#39414B]'
                    }`}
                  >
                    {st === 'all' ? 'All' : getOrderStatusLabel(st as OrderStatus)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={handleExport}>
                Export CSV
              </Button>
              {canCreateOrEdit && (
                <Button variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateModal}>
                  New Order
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Simplified, Airy Sales Orders Table */}
      <Card padded={false}>
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="No sales orders found"
            description="Adjust your search, product, status, or production planning filters — or create a new order."
            action={
              canCreateOrEdit ? (
                <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                  Create New Order
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset Filters
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                  <th className="py-3.5 px-5 font-semibold">Order ID</th>
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Product</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Qty / Value</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22272D] text-xs">
                {filteredOrders.map((order) => {
                  const linkedWo = workOrderBySalesId.get(order.id);
                  const meta = PRODUCT_CATALOG[order.productName];
                  return (
                    <tr
                      key={order.id}
                      className="group hover:bg-[#1B1E22] transition-colors"
                    >
                      {/* 1. Order ID + Delivery Date */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedOrderId(order.id)}
                          className="font-mono text-[13px] font-bold text-[#2FB463] hover:underline"
                        >
                          {order.orderNumber}
                        </button>
                        <p
                          className={`text-[11px] font-mono mt-0.5 ${
                            order.status === 'delayed' ? 'text-[#FF5A5D] font-semibold' : 'text-[#86909C]'
                          }`}
                        >
                          Due {formatShortDate(order.dueDate)}
                        </p>
                      </td>

                      {/* 2. Customer + City */}
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[13px] text-[#F2F4F6] truncate max-w-[200px]">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-[#86909C] mt-0.5">{order.customerCity}</p>
                      </td>

                      {/* 3. Product with rich custom emblem & clean WO chip */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <ProductBadgeIcon product={order.productName} size="md" />
                          <div className="leading-tight">
                            <p className="font-semibold text-[13px] text-[#F2F4F6]">
                              {order.productName}
                            </p>
                            <div className="mt-1">
                              {linkedWo ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2FB463]/12 border border-[#2FB463]/30 font-mono text-[10px] font-semibold text-[#2FB463]">
                                  {linkedWo.workOrderNumber}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#1D2024] border border-[#2A3038] font-mono text-[10px] text-[#86909C]">
                                  Not Planned
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 4. Quantity + Amount */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <p className="font-mono text-[13px] font-bold text-[#F2F4F6] tabular-nums">
                          {formatNumber(order.quantity)}{' '}
                          <span className="text-[10px] font-normal text-[#86909C]">{meta.unitLabel}</span>
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-[#2FB463] mt-0.5 tabular-nums">
                          {formatINR(order.totalAmount)}
                        </p>
                      </td>

                      {/* 5. Unique Status Dropdown with live colored status dots */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {canChangeStatus ? (
                          <div className="w-[148px]">
                            <CustomDropdown
                              size="sm"
                              variant="status"
                              ariaLabel={`Status for ${order.orderNumber}`}
                              value={order.status}
                              onChange={(val) =>
                                updateSalesOrderStatus(order.id, val as OrderStatus)
                              }
                              options={ALL_STATUSES.map((st) => ({
                                value: st,
                                label: getOrderStatusLabel(st),
                                dotColor:
                                  st === 'completed'
                                    ? '#2FB463'
                                    : st === 'delayed'
                                      ? '#E0181B'
                                      : st === 'in_production'
                                        ? '#3B82F6'
                                        : st === 'quality_check'
                                          ? '#E59D2C'
                                          : st === 'confirmed'
                                            ? '#0EA5A4'
                                            : '#64748B',
                              }))}
                            />
                          </div>
                        ) : (
                          <Badge tone={orderStatusTone(order.status)} dot>
                            {getOrderStatusLabel(order.status)}
                          </Badge>
                        )}
                      </td>

                      {/* 6. Clean Actions */}
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!linkedWo && canSendToProduction && (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<Factory className="h-3.5 w-3.5 text-[#2FB463]" />}
                              onClick={() => sendOrderToProduction(order.id)}
                            >
                              Plan
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            View
                          </Button>
                          {canCreateOrEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:text-[#2FB463] hover:bg-[#2FB463]/12"
                              title="Edit Order"
                              onClick={() => openEditModal(order)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:text-[#FF5A5D] hover:bg-[#E0181B]/12"
                              title="Delete Order"
                              onClick={() => setDeleteTarget(order)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.orderNumber ?? 'Order'}?`}
        subtitle={deleteTarget?.customerName}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) deleteSalesOrder(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete Order
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#C0C7D0] leading-relaxed">
          This permanently deletes the sales order and any linked production work order.
        </p>
      </Modal>
    </div>
  );
}
