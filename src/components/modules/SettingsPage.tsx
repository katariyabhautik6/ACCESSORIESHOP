import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  Database,
  Download,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { useTheme } from '../../context/ThemeContext';
import { ERPDatabase, ROLE_DEFINITIONS, ROLE_ORDER } from '../../types/erp';
import { getStorageUsageBytes } from '../../services/storage';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  ProgressBar,
  Select,
} from '../ui';
import { formatNumber } from '../../utils/format';

type SettingsTab = 'plant' | 'appearance' | 'roles' | 'data';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function SettingsPage() {
  const {
    db,
    user,
    updateSettings,
    resetAllData,
    importDatabase,
    pushToast,
  } = useERP();
  const { theme, setTheme } = useTheme();

  const [tab, setTab] = useState<SettingsTab>('plant');
  const [form, setForm] = useState(db.settings);
  const [gstinError, setGstinError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Keep form synced after Import JSON or Reset
  useEffect(() => {
    setForm(db.settings);
    setGstinError('');
  }, [db.settings]);

  const isDirty = useMemo(() => {
    return (
      form.plantName !== db.settings.plantName ||
      form.plantCode !== db.settings.plantCode ||
      form.location !== db.settings.location ||
      form.gstin !== db.settings.gstin ||
      form.activeShift !== db.settings.activeShift ||
      Number(form.dailyTargetUnits) !== db.settings.dailyTargetUnits ||
      Number(form.gstRatePercent) !== db.settings.gstRatePercent
    );
  }, [form, db.settings]);

  const storageInfo = useMemo(() => {
    const { usedBytes, dbBytes } = getStorageUsageBytes();
    return {
      usedKB: (usedBytes / 1024).toFixed(1),
      dbKB: (dbBytes / 1024).toFixed(1),
      pct: Math.min(100, Math.max(2, Math.round((usedBytes / (5 * 1024 * 1024)) * 100))),
    };
  }, [db.lastUpdated]);

  const canEdit = user?.role === 'admin' || user?.role === 'production_manager';
  const perShiftTarget = Math.round((Number(form.dailyTargetUnits) || 0) / 3);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGstin = form.gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      setGstinError('Enter a valid 15-character GSTIN (e.g. 27AABCA4819F1Z8).');
      return;
    }
    setGstinError('');
    updateSettings({
      ...form,
      gstin: cleanGstin,
      dailyTargetUnits: Math.max(100, Number(form.dailyTargetUnits)),
      gstRatePercent: Math.max(0, Math.min(28, Number(form.gstRatePercent))),
    });
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    }).catch(() => {});
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `a-shop-india-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast('Backup exported', 'Full JSON snapshot downloaded.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ERPDatabase;
        const result = importDatabase(parsed);
        if (!result.ok) pushToast('Import failed', result.error, 'error');
      } catch {
        pushToast('Import failed', 'Selected file is not valid JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'plant', label: 'Plant & GST', icon: <Building2 className="h-4 w-4" /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
    { id: 'roles', label: 'Roles & Access', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'data', label: 'Data & Backup', icon: <Database className="h-4 w-4" /> },
  ];

  const statsList = [
    { label: 'Sales Orders', value: db.salesOrders.length },
    { label: 'Work Orders', value: db.workOrders.length },
    { label: 'QC Logs', value: db.inspections.length },
    { label: 'Inventory SKUs', value: db.inventory.length },
    { label: 'Invoices', value: db.invoices.length },
    { label: 'Activity Logs', value: db.activities.length },
  ];

  return (
    <div className="space-y-5 anim-rise">
      {/* Clean Tab Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#17191B] border border-[#272C32] gap-1 max-w-full">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#2FB463] text-white shadow-[0_4px_12px_-4px_rgba(47,180,99,0.7)]'
                    : 'text-[#86909C] hover:text-[#F2F4F6]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-mono text-[#86909C]">
          Last saved: {new Date(db.lastUpdated).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {/* ==================== TAB 1: PLANT & GST ==================== */}
      {tab === 'plant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#24282E]">
              <div>
                <h2 className="font-display font-bold text-base text-[#F2F4F6]">
                  Plant &amp; Billing Defaults
                </h2>
                <p className="text-xs text-[#86909C] mt-0.5">
                  These values appear on invoices, Tally XML vouchers, and shift capacity bars.
                </p>
              </div>
              {isDirty && <Badge tone="amber" dot>Unsaved</Badge>}
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Company / Plant Name"
                  disabled={!canEdit}
                  value={form.plantName}
                  onChange={(e) => setForm({ ...form, plantName: e.target.value })}
                />
                <Input
                  label="Plant Code"
                  disabled={!canEdit}
                  value={form.plantCode}
                  onChange={(e) => setForm({ ...form, plantCode: e.target.value })}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Factory Address / Location"
                    disabled={!canEdit}
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div>
                  <Input
                    label="Company GSTIN (15 characters)"
                    disabled={!canEdit}
                    maxLength={15}
                    value={form.gstin}
                    onChange={(e) => {
                      setForm({ ...form, gstin: e.target.value.toUpperCase() });
                      setGstinError('');
                    }}
                  />
                  {gstinError && (
                    <p className="mt-1.5 text-[11px] text-[#FF5A5D] flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {gstinError}
                    </p>
                  )}
                </div>
                <Select
                  label="Default Active Shift"
                  disabled={!canEdit}
                  value={form.activeShift}
                  onChange={(e) =>
                    setForm({ ...form, activeShift: e.target.value as typeof form.activeShift })
                  }
                >
                  <option>Shift A</option>
                  <option>Shift B</option>
                  <option>Shift C</option>
                </Select>
                <Input
                  label="Daily Production Target (units)"
                  type="number"
                  min={100}
                  disabled={!canEdit}
                  value={form.dailyTargetUnits}
                  onChange={(e) => setForm({ ...form, dailyTargetUnits: Number(e.target.value) })}
                />
                <Input
                  label="Default GST Rate (%)"
                  type="number"
                  min={0}
                  max={28}
                  disabled={!canEdit}
                  value={form.gstRatePercent}
                  onChange={(e) => setForm({ ...form, gstRatePercent: Number(e.target.value) })}
                />
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-[#24282E]">
                  {isDirty && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setForm(db.settings);
                        setGstinError('');
                      }}
                    >
                      Discard
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    type="submit"
                    disabled={!isDirty}
                    icon={<Save className="h-4 w-4" />}
                  >
                    Save Settings
                  </Button>
                </div>
              )}
            </form>
          </Card>

          {/* Compact Live Summary Side Card */}
          <Card className="lg:col-span-4 space-y-4">
            <h3 className="font-display font-bold text-sm text-[#F2F4F6]">Live Preview</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#24282E]">
                <span className="text-[#86909C]">State Code</span>
                <span className="font-mono font-semibold text-[#F2F4F6]">
                  {form.gstin.slice(0, 2) || '--'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#24282E]">
                <span className="text-[#86909C]">GST Split (Same State)</span>
                <span className="font-mono font-semibold text-[#2FB463]">
                  {Number(form.gstRatePercent) / 2}% + {Number(form.gstRatePercent) / 2}%
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#24282E]">
                <span className="text-[#86909C]">Per-Shift Capacity</span>
                <span className="font-mono font-semibold text-[#F2F4F6]">
                  {formatNumber(perShiftTarget)} units
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#86909C]">Active Shift</span>
                <Badge tone="green" dot>{form.activeShift}</Badge>
              </div>
            </div>
            <p className="text-[11px] text-[#86909C] leading-relaxed">
              Changes apply instantly across Production Planning shift bars, Billing invoices, and Tally XML exports.
            </p>
          </Card>
        </div>
      )}

      {/* ==================== TAB 2: APPEARANCE ==================== */}
      {tab === 'appearance' && (
        <Card className="max-w-2xl space-y-5">
          <div>
            <h2 className="font-display font-bold text-base text-[#F2F4F6]">Theme Preference</h2>
            <p className="text-xs text-[#86909C] mt-0.5">
              Choose your preferred theme for this device.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`group rounded-2xl border p-4 text-left transition-all ${
                theme === 'dark'
                  ? 'border-[#2FB463] ring-2 ring-[#2FB463]/20'
                  : 'border-[#272C32] hover:border-[#3A434E]'
              }`}
            >
              <div
                style={{ backgroundColor: '#121314', borderColor: '#272C32' }}
                className="h-24 rounded-xl border p-3 flex flex-col justify-between"
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2FB463]" />
                  <span style={{ backgroundColor: '#272C32' }} className="h-2 w-14 rounded-full" />
                </div>
                <div className="flex gap-2">
                  <div
                    style={{ backgroundColor: '#17191B', borderColor: '#272C32' }}
                    className="h-8 flex-1 rounded-lg border"
                  />
                  <div
                    style={{ backgroundColor: '#17191B', borderColor: '#272C32' }}
                    className="h-8 flex-1 rounded-lg border"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between mt-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F2F4F6]">
                  <Moon className="h-4 w-4 text-[#2FB463]" /> Dark Mode
                </span>
                {theme === 'dark' && <Badge tone="green">Active</Badge>}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`group rounded-2xl border p-4 text-left transition-all ${
                theme === 'light'
                  ? 'border-[#2FB463] ring-2 ring-[#2FB463]/20'
                  : 'border-[#272C32] hover:border-[#3A434E]'
              }`}
            >
              <div className="h-24 rounded-xl bg-[#F3F5F7] border border-[#DCE1E7] p-3 flex flex-col justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2FB463]" />
                  <span className="h-2 w-14 rounded-full bg-[#CBD5E1]" />
                </div>
                <div className="flex gap-2">
                  <div className="h-8 flex-1 rounded-lg bg-white border border-[#DCE1E7]" />
                  <div className="h-8 flex-1 rounded-lg bg-white border border-[#DCE1E7]" />
                </div>
              </div>
              <div className="flex items-center justify-between mt-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F2F4F6]">
                  <Sun className="h-4 w-4 text-[#E59D2C]" /> Light Mode
                </span>
                {theme === 'light' && <Badge tone="green">Active</Badge>}
              </div>
            </button>
          </div>
        </Card>
      )}

      {/* ==================== TAB 3: ROLES & ACCESS ==================== */}
      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-[#F2F4F6]">
                Role Accounts &amp; Permissions
              </h2>
              <p className="text-xs text-[#86909C] mt-0.5">
                Access overview across all {ROLE_ORDER.length} active A-SHOP INDIA roles.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ROLE_ORDER.map((rKey) => {
              const def = ROLE_DEFINITIONS[rKey];
              const isCurrent = user?.role === rKey;
              return (
                <Card
                  key={rKey}
                  accent={isCurrent ? 'green' : 'none'}
                  className="space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-bold text-base text-[#F2F4F6]">
                          {def.label}
                        </h3>
                        {isCurrent && <Badge tone="green" dot>Current</Badge>}
                      </div>
                      <p className="text-xs text-[#86909C] mt-0.5">{def.department}</p>
                    </div>
                    <span className="font-mono text-[10px] text-[#86909C]">{def.employeeCode}</span>
                  </div>

                  {/* Quick Copy Credentials */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#F2F4F6] truncate">
                        {def.demoEmail}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${rKey}-email`, def.demoEmail)}
                        className="text-[#86909C] hover:text-[#2FB463] shrink-0"
                        title="Copy email"
                      >
                        {copiedKey === `${rKey}-email` ? (
                          <Check className="h-3.5 w-3.5 text-[#2FB463]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="rounded-lg bg-[#121314] border border-[#262B31] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#2FB463] truncate">
                        {def.demoPassword}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${rKey}-pw`, def.demoPassword)}
                        className="text-[#86909C] hover:text-[#2FB463] shrink-0"
                        title="Copy password"
                      >
                        {copiedKey === `${rKey}-pw` ? (
                          <Check className="h-3.5 w-3.5 text-[#2FB463]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Module Chips */}
                  <div className="pt-2 border-t border-[#24282E] flex flex-wrap gap-1.5">
                    {def.allowedSections.map((sec) => (
                      <span
                        key={sec}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#121314] border border-[#272C32] text-[#86909C] capitalize"
                      >
                        {sec.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: DATA & BACKUP ==================== */}
      {tab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-[#F2F4F6]">
                  Backup &amp; Restore
                </h2>
                <p className="text-xs text-[#86909C] mt-0.5">
                  Export or restore a JSON backup file anytime.
                </p>
              </div>
              <Badge tone="green" dot>Active</Badge>
            </div>

            <div className="rounded-xl bg-[#121314] border border-[#262B31] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#F2F4F6]">Storage Used</span>
                <span className="font-mono font-bold text-[#2FB463]">
                  {storageInfo.dbKB} KB / 5,120 KB
                </span>
              </div>
              <ProgressBar value={storageInfo.pct} max={100} tone="green" height="sm" />
              <p className="text-[11px] text-[#86909C]">
                Total origin footprint: {storageInfo.usedKB} KB
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {statsList.map((s) => (
                <div key={s.label} className="rounded-xl bg-[#121314] border border-[#262B31] p-3">
                  <p className="text-[10px] font-mono uppercase text-[#86909C]">{s.label}</p>
                  <p className="font-display text-xl font-bold text-[#F2F4F6] mt-0.5 tabular-nums">
                    {s.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Button variant="primary" icon={<Download className="h-4 w-4" />} onClick={handleExportJson}>
                Export JSON Backup
              </Button>
              <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
                Import JSON Backup
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportJson}
              />
            </div>
          </Card>

          {/* Danger Zone Card */}
          <Card accent="red" className="lg:col-span-5 space-y-4">
            <div>
              <h3 className="font-display font-bold text-base text-[#FF5A5D]">Danger Zone</h3>
              <p className="text-xs text-[#86909C] mt-1 leading-relaxed">
                Resetting restores all orders, work orders, QC logs, stock levels, and invoices back to the initial A-SHOP INDIA default dataset.
              </p>
            </div>
            <Button
              variant="danger"
              className="w-full"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={() => setConfirmReset(true)}
            >
              Reset Local Dataset
            </Button>
          </Card>
        </div>
      )}

      {/* Reset Confirm Modal */}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset All Data?"
        subtitle="Restores all records to the initial A-SHOP INDIA dataset."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetAllData();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#C0C7D0] leading-relaxed">
          Your current login stays active while orders, plans, QC logs, stock, and invoices reset to default.
        </p>
      </Modal>
    </div>
  );
}
