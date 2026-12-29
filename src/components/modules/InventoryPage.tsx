import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Boxes,
  Plus,
  Search,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { InventoryItem } from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  Input,
  MetricTile,
  Modal,
  ProgressBar,
  Select,
} from '../ui';
import { formatINR, formatNumber, formatShortDate } from '../../utils/format';

export function InventoryPage() {
  const { db, user, globalSearch, lowStockItems, adjustInventoryStock, addInventoryItem } = useERP();
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'issue'>('add');
  const [adjustQty, setAdjustQty] = useState(250);
  const [adjustNote, setAdjustNote] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newSku, setNewSku] = useState({
    sku: 'RM-NEW-101',
    name: '',
    category: 'Raw Material' as InventoryItem['category'],
    unit: 'pcs',
    currentStock: 500,
    minThreshold: 200,
    unitCost: 45,
    supplier: '',
    warehouseBin: 'BIN-E01',
  });

  const canModify =
    user?.role === 'admin' ||
    user?.role === 'production_manager' ||
    user?.role === 'production_operator';

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return db.inventory.filter((item) => {
      const lowOk = !onlyLow || item.currentStock < item.minThreshold;
      const searchOk =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        item.supplier.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      return lowOk && searchOk;
    });
  }, [db.inventory, onlyLow, query]);

  const totalInventoryValue = useMemo(
    () => db.inventory.reduce((s, item) => s + item.currentStock * item.unitCost, 0),
    [db.inventory]
  );

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem || adjustQty <= 0) return;
    adjustInventoryStock(
      adjustItem.id,
      adjustMode === 'add' ? adjustQty : -adjustQty,
      adjustNote.trim() || undefined
    );
    setAdjustItem(null);
    setAdjustNote('');
  };

  const handleAddSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.name.trim()) return;
    addInventoryItem({
      ...newSku,
      name: newSku.name.trim(),
      supplier: newSku.supplier.trim() || 'A-SHOP Approved Vendor',
      currentStock: Math.max(0, Number(newSku.currentStock)),
      minThreshold: Math.max(0, Number(newSku.minThreshold)),
      unitCost: Math.max(0, Number(newSku.unitCost)),
    });
    setCreateOpen(false);
    setNewSku({
      sku: `RM-NEW-${100 + db.inventory.length + 1}`,
      name: '',
      category: 'Raw Material',
      unit: 'pcs',
      currentStock: 500,
      minThreshold: 200,
      unitCost: 45,
      supplier: '',
      warehouseBin: 'BIN-E01',
    });
  };

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile label="Total SKUs" value={db.inventory.length} backdrop="inventory" tone="green" />
        <MetricTile
          label="Stock Value"
          value={formatINR(totalInventoryValue, true)}
          backdrop="billing"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Low Stock Alerts"
          value={lowStockItems.length}
          backdrop="rejection"
          tone={lowStockItems.length > 0 ? 'red' : 'green'}
          valueClassName={lowStockItems.length > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
        <MetricTile
          label="Healthy SKUs"
          value={db.inventory.length - lowStockItems.length}
          backdrop="completed"
          tone="green"
        />
      </div>

      {/* Controls */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="w-full sm:w-72">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, material, supplier..."
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <button
              onClick={() => setOnlyLow((prev) => !prev)}
              className={`h-10 px-3.5 rounded-lg text-xs font-medium border inline-flex items-center gap-2 transition-colors ${
                onlyLow
                  ? 'bg-[#E0181B]/18 border-[#E0181B]/55 text-[#FF6467]'
                  : 'bg-[#121314] border-[#272C32] text-[#9AA4B0] hover:text-white'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Low Stock Only ({lowStockItems.length})
            </button>
          </div>
          {canModify && (
            <Button variant="primary" size="md" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Add SKU
            </Button>
          )}
        </div>
      </Card>

      {/* Inventory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const isLow = item.currentStock < item.minThreshold;
          const pct = Math.min(100, Math.round((item.currentStock / Math.max(1, item.minThreshold * 2)) * 100));
          return (
            <Card key={item.id} accent={isLow ? 'red' : 'none'} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#C0C7D0] px-2 py-0.5 rounded bg-[#121314] border border-[#272C32]">
                    {item.sku}
                  </span>
                  <Badge tone={isLow ? 'red' : 'green'} dot>
                    {isLow ? 'Reorder Alert' : 'Healthy'}
                  </Badge>
                </div>
                <h3 className="font-display font-semibold text-sm text-[#F2F4F6] mt-3 leading-snug">
                  {item.name}
                </h3>
                <p className="text-[11px] text-[#86909C] mt-1">
                  {item.category} · {item.supplier}
                </p>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span
                      className={`font-display text-2xl font-bold tabular-nums ${
                        isLow ? 'text-[#FF4D50]' : 'text-[#F2F4F6]'
                      }`}
                    >
                      {formatNumber(item.currentStock)}{' '}
                      <span className="text-xs font-mono text-[#86909C] font-normal">
                        {item.unit}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono text-[#86909C]">
                      Min: {formatNumber(item.minThreshold)}
                    </span>
                  </div>
                  <ProgressBar
                    value={pct}
                    max={100}
                    tone={isLow ? 'red' : 'green'}
                    height="sm"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-[#86909C] mt-3 pt-3 border-t border-[#23272D]">
                  <span>Bin: {item.warehouseBin}</span>
                  <span>{formatINR(item.unitCost)} / {item.unit}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-[#5B646F]">
                  Restocked {formatShortDate(item.lastRestocked)}
                </span>
                {canModify ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ArrowDown className="h-3 w-3 text-[#FF6467]" />}
                      onClick={() => {
                        setAdjustItem(item);
                        setAdjustMode('issue');
                        setAdjustQty(50);
                      }}
                    >
                      Issue
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<ArrowUp className="h-3 w-3" />}
                      onClick={() => {
                        setAdjustItem(item);
                        setAdjustMode('add');
                        setAdjustQty(250);
                      }}
                    >
                      Restock
                    </Button>
                  </div>
                ) : (
                  <Boxes className="h-4 w-4 text-[#5B646F]" />
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title={`${adjustMode === 'add' ? 'Restock' : 'Issue'} Material · ${adjustItem?.sku ?? ''}`}
        subtitle={adjustItem?.name}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdjustItem(null)}>
              Cancel
            </Button>
            <Button
              variant={adjustMode === 'add' ? 'primary' : 'danger'}
              type="submit"
              form="adjust-stock-form"
            >
              Confirm {adjustMode === 'add' ? 'Restock' : 'Issue'}
            </Button>
          </>
        }
      >
        <form id="adjust-stock-form" onSubmit={handleAdjustSubmit} className="space-y-4">
          <div className="rounded-lg bg-[#121314] border border-[#262B31] p-3 flex items-center justify-between text-xs">
            <span className="text-[#86909C]">Current Stock</span>
            <span className="font-mono font-semibold text-[#F2F4F6]">
              {adjustItem ? `${formatNumber(adjustItem.currentStock)} ${adjustItem.unit}` : ''}
            </span>
          </div>
          <Input
            label={`Quantity (${adjustItem?.unit ?? 'units'})`}
            type="number"
            min={1}
            value={adjustQty}
            onChange={(e) => setAdjustQty(Number(e.target.value))}
          />
          <Input
            label="Reference / Reason"
            value={adjustNote}
            onChange={(e) => setAdjustNote(e.target.value)}
            placeholder="e.g. PO-4018 received or issued to CNC Cell B"
          />
        </form>
      </Modal>

      {/* Add SKU Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add New Inventory SKU"
        subtitle="Track raw materials, fasteners, or packaging stock locally."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="add-sku-form">
              Add SKU
            </Button>
          </>
        }
      >
        <form id="add-sku-form" onSubmit={handleAddSku} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="SKU Code"
              required
              value={newSku.sku}
              onChange={(e) => setNewSku({ ...newSku, sku: e.target.value })}
            />
            <Select
              label="Category"
              value={newSku.category}
              onChange={(e) =>
                setNewSku({ ...newSku, category: e.target.value as InventoryItem['category'] })
              }
            >
              <option>Raw Material</option>
              <option>Sub-Assembly</option>
              <option>Fastener</option>
              <option>Finishing</option>
              <option>Packaging</option>
            </Select>
            <div className="sm:col-span-2">
              <Input
                label="Material Name *"
                required
                value={newSku.name}
                onChange={(e) => setNewSku({ ...newSku, name: e.target.value })}
                placeholder="e.g. Brass Threaded Insert M5"
              />
            </div>
            <Input
              label="Opening Stock"
              type="number"
              min={0}
              value={newSku.currentStock}
              onChange={(e) => setNewSku({ ...newSku, currentStock: Number(e.target.value) })}
            />
            <Input
              label="Min Threshold"
              type="number"
              min={0}
              value={newSku.minThreshold}
              onChange={(e) => setNewSku({ ...newSku, minThreshold: Number(e.target.value) })}
            />
            <Input
              label="Unit Cost (₹)"
              type="number"
              min={0}
              value={newSku.unitCost}
              onChange={(e) => setNewSku({ ...newSku, unitCost: Number(e.target.value) })}
            />
            <Input
              label="Unit"
              value={newSku.unit}
              onChange={(e) => setNewSku({ ...newSku, unit: e.target.value })}
              placeholder="pcs / kg / L"
            />
            <Input
              label="Supplier"
              value={newSku.supplier}
              onChange={(e) => setNewSku({ ...newSku, supplier: e.target.value })}
            />
            <Input
              label="Warehouse Bin"
              value={newSku.warehouseBin}
              onChange={(e) => setNewSku({ ...newSku, warehouseBin: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
