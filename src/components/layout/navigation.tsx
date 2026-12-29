import React from 'react';
import {
  Activity,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Factory,
  GanttChartSquare,
  LayoutDashboard,
  PackageCheck,
  ReceiptIndianRupee,
  RefreshCw,
  Settings,
  ShoppingBag,
} from 'lucide-react';
import { NavSection } from '../../types/erp';

export interface NavItemConfig {
  id: NavSection;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ReactNode;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Overview',
    description: 'Overview, alerts & live trends',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: 'sales_orders',
    label: 'Sales Orders',
    shortLabel: 'Orders',
    description: 'Customer orders, priorities & fulfillment',
    icon: <ShoppingBag className="h-4 w-4" />,
  },
  {
    id: 'production_planning',
    label: 'Production Planning',
    shortLabel: 'Planning',
    description: 'Orders, planning & workflow steps',
    icon: <GanttChartSquare className="h-4 w-4" />,
  },
  {
    id: 'production',
    label: 'Production Tracking',
    shortLabel: 'Tracking',
    description: 'Live floor progress & stage logs',
    icon: <Factory className="h-4 w-4" />,
  },
  {
    id: 'quality_control',
    label: 'Quality Control',
    shortLabel: 'QC',
    description: 'Pass, reject, rework & wastage',
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    id: 'final_production',
    label: 'Final Production',
    shortLabel: 'Final',
    description: 'Ready quantities & dispatch check',
    icon: <PackageCheck className="h-4 w-4" />,
  },
  {
    id: 'inventory',
    label: 'Inventory',
    shortLabel: 'Inventory',
    description: 'Raw materials, SKUs & reorder alerts',
    icon: <Boxes className="h-4 w-4" />,
  },
  {
    id: 'tally_integration',
    label: 'Tally Integration',
    shortLabel: 'Tally Billing',
    description: 'Billing vouchers & Tally XML export',
    icon: <RefreshCw className="h-4 w-4" />,
  },
  {
    id: 'billing',
    label: 'Billing & GST',
    shortLabel: 'Billing',
    description: 'GST invoices, collections & overdue tracking',
    icon: <ReceiptIndianRupee className="h-4 w-4" />,
  },
  {
    id: 'reports',
    label: 'Reports',
    shortLabel: 'Reports',
    description: 'All reports & CSV export',
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    id: 'activity_log',
    label: 'Activity Log',
    shortLabel: 'Audit Log',
    description: 'Timestamped activity history',
    icon: <Activity className="h-4 w-4" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    description: 'Plant profile, backup export & data reset',
    icon: <Settings className="h-4 w-4" />,
  },
];

export const NAV_MAP: Record<NavSection, NavItemConfig> = NAV_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NavSection, NavItemConfig>
);
