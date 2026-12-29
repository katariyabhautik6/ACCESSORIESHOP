export type UserRole =
  | 'admin'
  | 'sales_executive'
  | 'production_manager'
  | 'production_operator'
  | 'accountant';

export type NavSection =
  | 'dashboard'
  | 'sales_orders'
  | 'production_planning'
  | 'production'
  | 'quality_control'
  | 'final_production'
  | 'inventory'
  | 'tally_integration'
  | 'billing'
  | 'reports'
  | 'activity_log'
  | 'settings';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'in_production'
  | 'quality_check'
  | 'completed'
  | 'delayed'
  | 'cancelled';

export type Priority = 'low' | 'medium' | 'high' | 'critical';

export type ProductionStage =
  | 'queued'
  | 'cutting'
  | 'assembly'
  | 'finishing'
  | 'qc_check'
  | 'completed';

export type QCStatus = 'pending' | 'passed' | 'rework' | 'rejected';

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'overdue';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  department: string;
  description: string;
  demoEmail: string;
  demoPassword: string;
  demoName: string;
  employeeCode: string;
  shift: string;
  allowedSections: NavSection[];
  defaultSection: NavSection;
  permissions: string[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  employeeCode: string;
  shift: string;
  avatarInitials: string;
  loginAt: string;
}

export const PRODUCT_TYPES = [
  'PU Labels',
  'Woven Labels',
  'Tags',
  'Buttons',
  'Metal ID',
  'Threads',
  'Zippers',
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number];

export interface ProductMeta {
  type: ProductType;
  skuPrefix: string;
  defaultUnitPrice: number;
  defaultLine: string;
  defaultMachine: string;
  unitLabel: string;
  specPlaceholder: string;
}

export const PRODUCT_CATALOG: Record<ProductType, ProductMeta> = {
  'PU Labels': {
    type: 'PU Labels',
    skuPrefix: 'ASI-PUL',
    defaultUnitPrice: 18,
    defaultLine: 'Heat Press & Emboss Line',
    defaultMachine: 'HP-EMB-04 Hydraulic',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. 55×28 mm · 1.4 mm Matte Tan PU · Rounded corners · 4 stitch holes',
  },
  'Woven Labels': {
    type: 'Woven Labels',
    skuPrefix: 'ASI-WVL',
    defaultUnitPrice: 8,
    defaultLine: 'Jacquard Loom Line 1',
    defaultMachine: 'MULLER-NFJ53 Loom',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. 60×20 mm · High-density damask weave · End-fold · 100% polyester',
  },
  Tags: {
    type: 'Tags',
    skuPrefix: 'ASI-TAG',
    defaultUnitPrice: 11,
    defaultLine: 'Offset & Die-Cut Line',
    defaultMachine: 'HEIDEL-CD74 Press',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. 90×50 mm · 400 GSM Art Card · Matte lamination · 4 mm brass eyelet',
  },
  Buttons: {
    type: 'Buttons',
    skuPrefix: 'ASI-BTN',
    defaultUnitPrice: 6,
    defaultLine: 'Molding & Plating Line',
    defaultMachine: 'BTN-AUTO-220 Lathe',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. 24L (15 mm) · Antique brass alloy · 4-hole rimmed · Nickle-free',
  },
  'Metal ID': {
    type: 'Metal ID',
    skuPrefix: 'ASI-MID',
    defaultUnitPrice: 28,
    defaultLine: 'Die-Casting & Laser Cell',
    defaultMachine: 'ZAMAK-DC88 / Laser-02',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. 42×12 mm · Zamak zinc alloy · Brushed gunmetal · Twin rivet pins',
  },
  Threads: {
    type: 'Threads',
    skuPrefix: 'ASI-THR',
    defaultUnitPrice: 145,
    defaultLine: 'Spinning & Dyeing Line',
    defaultMachine: 'WIND-POLY-12 Coner',
    unitLabel: 'cones',
    specPlaceholder: 'e.g. 40/2 Spun Polyester · 5,000 m cone · Pantone 19-4007 TC · Mercerized',
  },
  Zippers: {
    type: 'Zippers',
    skuPrefix: 'ASI-ZIP',
    defaultUnitPrice: 34,
    defaultLine: 'Zipper Assembly Line',
    defaultMachine: 'ZIP-YKK5-AUTO',
    unitLabel: 'pcs',
    specPlaceholder: 'e.g. #5 Brass Closed-End · 18 cm · Auto-lock antique puller · Black tape',
  },
};

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  contact: string;
  customerCity: string;
  productSku: string;
  productName: ProductType;
  specifications: string;
  designDetails: string;
  category: string;
  quantity: number;
  producedQuantity: number;
  unitPrice: number;
  totalAmount: number;
  status: OrderStatus;
  priority: Priority;
  orderDate: string;
  dueDate: string;
  assignedTo: string;
  notes?: string;
}

export type StageStatus = 'pending' | 'in_progress' | 'on_hold' | 'completed';

export interface StageUpdateLog {
  id: string;
  timestamp: string;
  operatorName: string;
  actorRole: UserRole;
  inputQty: number;
  producedQty: number;
  rejectedQty: number;
  wastageQty: number;
  pendingQty: number;
  status: StageStatus;
  remarks: string;
}

export interface StageRecord {
  id: string;
  sequence: number;
  name: string;
  assignedOperator: string;
  machine: string;
  status: StageStatus;
  inputQty: number;
  producedQty: number;
  rejectedQty: number;
  wastageQty: number;
  pendingQty: number;
  remarks: string;
  startedAt?: string;
  updatedAt?: string;
  completedAt?: string;
  logs: StageUpdateLog[];
}

export const PRODUCT_WORKFLOWS: Record<ProductType, { name: string; machine: string }[]> = {
  'PU Labels': [
    { name: 'Sheet Cutting', machine: 'CUT-HYD-01' },
    { name: 'Embossing / Debossing', machine: 'HP-EMB-04 Hydraulic' },
    { name: 'Screen / Foil Printing', machine: 'FOIL-PR-02' },
    { name: 'Edge Finishing & QC', machine: 'QC-OPT-09' },
    { name: 'Packing', machine: 'PKG-LIN-01' },
  ],
  'Woven Labels': [
    { name: 'Yarn Warping', machine: 'WRP-03 Tension' },
    { name: 'Jacquard Weaving', machine: 'MULLER-NFJ53 Loom' },
    { name: 'Ultrasonic Cutting & Fold', machine: 'ULT-CUT-07' },
    { name: 'Quality Inspection', machine: 'QC-LGT-04' },
    { name: 'Packing', machine: 'PKG-LIN-01' },
  ],
  Tags: [
    { name: 'Board Cutting', machine: 'GUIL-115 Cutter' },
    { name: 'Offset & Foil Printing', machine: 'HEIDEL-CD74 Press' },
    { name: 'Die-Cut & Eyeleting', machine: 'EYE-AUTO-05' },
    { name: 'Stringing & QC', machine: 'STR-TBL-02' },
    { name: 'Packing', machine: 'PKG-LIN-02' },
  ],
  Buttons: [
    { name: 'Molding / Casting', machine: 'BTN-AUTO-220 Lathe' },
    { name: 'Laser Engraving', machine: 'LSR-BTN-06' },
    { name: 'Electroplating & Polish', machine: 'PLT-BAR-03' },
    { name: 'Quality Inspection', machine: 'QC-VIS-02' },
    { name: 'Packing', machine: 'PKG-CNT-04' },
  ],
  'Metal ID': [
    { name: 'Die-Casting', machine: 'ZAMAK-DC88' },
    { name: 'CNC Grinding & Buffing', machine: 'BUF-02 Rotary' },
    { name: 'Enamel / Plating', machine: 'ENM-COAT-04' },
    { name: 'Laser Marking & QC', machine: 'Laser-02 Fiber' },
    { name: 'Packing', machine: 'PKG-FOAM-01' },
  ],
  Threads: [
    { name: 'Spinning & Twisting', machine: 'TWST-POLY-08' },
    { name: 'Custom Shade Dyeing', machine: 'DYE-HT-04 Vat' },
    { name: 'Lubrication & Mercerizing', machine: 'MRC-LINE-02' },
    { name: 'Cone Winding & QC', machine: 'WIND-POLY-12 Coner' },
    { name: 'Packing', machine: 'PKG-CTN-03' },
  ],
  Zippers: [
    { name: 'Tape Weaving', machine: 'TP-LOOM-06' },
    { name: 'Teeth Mounting', machine: 'ZIP-TM-03' },
    { name: 'Slider & Puller Assembly', machine: 'ZIP-YKK5-AUTO' },
    { name: 'Pull-Test QC', machine: 'TNS-TEST-01' },
    { name: 'Packing', machine: 'PKG-LIN-03' },
  ],
};

export const FLOOR_OPERATORS = [
  'Suresh Yadav',
  'Mahesh Pawar',
  'Deepak Verma',
  'Ramesh Shinde',
  'Kiran Jadhav',
  'Meera Joshi',
];

export interface WorkOrder {
  id: string;
  workOrderNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  productName: string;
  productSku: string;
  targetQty: number;
  producedQty: number;
  defectQty: number;
  stage: ProductionStage;
  line: string;
  machine: string;
  operatorName: string;
  shift: 'Shift A' | 'Shift B' | 'Shift C';
  priority: Priority;
  startDate: string;
  dueDate: string;
  efficiency: number;
  status: 'active' | 'paused' | 'completed' | 'delayed';
  assignedBy?: string;
  assignedAt?: string;
  stages: StageRecord[];
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: 'Raw Material' | 'Fastener' | 'Packaging' | 'Sub-Assembly' | 'Finishing';
  unit: string;
  currentStock: number;
  minThreshold: number;
  unitCost: number;
  supplier: string;
  warehouseBin: string;
  lastRestocked: string;
}

export interface QualityInspection {
  id: string;
  inspectionCode: string;
  workOrderNumber: string;
  salesOrderId?: string;
  productName: string;
  batchSize: number;
  inspectedQty: number;
  passedQty: number;
  failedQty: number;
  wastageQty: number;
  defectReason: string;
  inspector: string;
  date: string;
  status: QCStatus;
  remarks?: string;
}

export interface TallyTransferRecord {
  id: string;
  voucherNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  customerName: string;
  customerGstin: string;
  productName: string;
  finalQuantity: number;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  transferredAt: string;
  transferredBy: string;
  status: 'transferred_demo' | 'failed_demo';
  voucherType: 'Sales Voucher (Demo)' | 'Sales Voucher (Simulated)';
  notes?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  customerName: string;
  customerGstin: string;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  issuedDate: string;
  dueDate: string;
  paidDate?: string;
  status: InvoiceStatus;
  paymentMode?: 'NEFT/RTGS' | 'UPI' | 'Bank Transfer' | 'Cheque';
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module: NavSection | 'auth';
  action: string;
  details: string;
  severity: 'normal' | 'success' | 'warning' | 'critical';
  refCode?: string;
}

export interface DailyProductionPoint {
  date: string;
  target: number;
  actual: number;
  defects: number;
  shiftA: number;
  shiftB: number;
  shiftC: number;
}

export interface PlantSettings {
  plantName: string;
  plantCode: string;
  location: string;
  gstin: string;
  dailyTargetUnits: number;
  gstRatePercent: number;
  currency: 'INR';
  activeShift: 'Shift A' | 'Shift B' | 'Shift C';
  lowStockAlertEnabled: boolean;
  autoQCFlagThreshold: number;
}

export interface ERPDatabase {
  version: number;
  salesOrders: SalesOrder[];
  workOrders: WorkOrder[];
  inventory: InventoryItem[];
  inspections: QualityInspection[];
  invoices: Invoice[];
  tallyTransfers: TallyTransferRecord[];
  activities: ActivityEntry[];
  productionTrend: DailyProductionPoint[];
  settings: PlantSettings;
  lastUpdated: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  admin: {
    id: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    department: 'Executive Operations',
    description: 'Full plant oversight, user access, financials, and system configuration.',
    demoEmail: 'admin@ashopindia.in',
    demoPassword: 'admin123',
    demoName: 'Rajesh Kulkarni',
    employeeCode: 'ASI-001',
    shift: 'General',
    allowedSections: [
      'dashboard',
      'sales_orders',
      'production_planning',
      'production',
      'quality_control',
      'final_production',
      'inventory',
      'tally_integration',
      'billing',
      'reports',
      'activity_log',
      'settings',
    ],
    defaultSection: 'dashboard',
    permissions: ['All Modules', 'User Roles', 'Invoices', 'System Reset'],
  },
  sales_executive: {
    id: 'sales_executive',
    label: 'Sales Executive',
    shortLabel: 'Sales',
    department: 'Commercial & Sales',
    description: 'Create customer sales orders, track dispatches, and monitor order status.',
    demoEmail: 'sales@ashopindia.in',
    demoPassword: 'sales123',
    demoName: 'Priya Deshmukh',
    employeeCode: 'ASI-014',
    shift: 'General',
    allowedSections: ['dashboard', 'sales_orders', 'reports'],
    defaultSection: 'dashboard',
    permissions: ['Create Orders', 'Edit Orders', 'Delete Orders', 'Sales Reports'],
  },
  production_manager: {
    id: 'production_manager',
    label: 'Production Manager',
    shortLabel: 'Prod. Mgr',
    department: 'Manufacturing Ops',
    description: 'Schedule work orders, balance shift capacity, oversee QC and material stock.',
    demoEmail: 'manager@ashopindia.in',
    demoPassword: 'manager123',
    demoName: 'Vikramaditya Nair',
    employeeCode: 'ASI-022',
    shift: 'Shift A',
    allowedSections: [
      'dashboard',
      'sales_orders',
      'production_planning',
      'production',
      'quality_control',
      'final_production',
      'inventory',
      'reports',
      'activity_log',
    ],
    defaultSection: 'dashboard',
    permissions: ['Work Orders', 'Line Scheduling', 'QC Approvals', 'Stock Alerts'],
  },
  production_operator: {
    id: 'production_operator',
    label: 'Production Operator',
    shortLabel: 'Operator',
    department: 'Shop Floor · Line 2',
    description: 'Execute assigned floor batches, log output quantities, and report defects.',
    demoEmail: 'operator@ashopindia.in',
    demoPassword: 'operator123',
    demoName: 'Suresh Yadav',
    employeeCode: 'ASI-108',
    shift: 'Shift A',
    allowedSections: ['dashboard', 'production'],
    defaultSection: 'dashboard',
    permissions: ['Assigned Stages Only', 'Log Output', 'Report Defects', 'Remarks'],
  },
  accountant: {
    id: 'accountant',
    label: 'Accountant',
    shortLabel: 'Accounts',
    department: 'Finance & GST',
    description: 'Manage GST invoicing, reconcile payments, and monitor receivables.',
    demoEmail: 'accounts@ashopindia.in',
    demoPassword: 'accounts123',
    demoName: 'Ananya Chatterjee',
    employeeCode: 'ASI-031',
    shift: 'General',
    allowedSections: ['dashboard', 'final_production', 'tally_integration', 'billing', 'reports'],
    defaultSection: 'dashboard',
    permissions: ['Final Production Review', 'Tally Billing Transfer', 'Invoices', 'Billing Reports'],
  },
};

export const ROLE_ORDER: UserRole[] = [
  'admin',
  'sales_executive',
  'production_manager',
  'accountant',
];
