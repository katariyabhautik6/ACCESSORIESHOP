import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FilePlus2,
  Printer,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { Invoice } from '../../types/erp';
import {
  Badge,
  Button,
  Card,
  Input,
  MetricTile,
  Modal,
  Select,
} from '../ui';
import { formatINR, formatShortDate } from '../../utils/format';
import { invoiceStatusTone } from '../../utils/badges';

export function BillingPage() {
  const { db, user, createInvoiceFromOrder, updateInvoiceStatus } = useERP();
  const [createOpen, setCreateOpen] = useState(false);
  const [previewInv, setPreviewInv] = useState<Invoice | null>(null);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [payMode, setPayMode] = useState<NonNullable<Invoice['paymentMode']>>('NEFT/RTGS');

  const unbilledOrders = db.salesOrders.filter(
    (so) => !db.invoices.some((inv) => inv.salesOrderId === so.id)
  );
  const [selectedOrderId, setSelectedOrderId] = useState(unbilledOrders[0]?.id ?? db.salesOrders[0]?.id ?? '');
  const [gstin, setGstin] = useState('27AABCU9603R1ZM');

  const canManage = user?.role === 'admin' || user?.role === 'accountant';

  const summary = useMemo(() => {
    const totalBilled = db.invoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = db.invoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.totalAmount, 0);
    const overdue = db.invoices
      .filter((i) => i.status === 'overdue')
      .reduce((s, i) => s + i.totalAmount, 0);
    const pending = db.invoices
      .filter((i) => i.status === 'issued' || i.status === 'draft')
      .reduce((s, i) => s + i.totalAmount, 0);
    return { totalBilled, collected, overdue, pending };
  }, [db.invoices]);

  const handleGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedOrderId || unbilledOrders[0]?.id || db.salesOrders[0]?.id;
    if (!targetId) return;
    createInvoiceFromOrder(targetId, gstin.trim());
    setCreateOpen(false);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    updateInvoiceStatus(payInv.id, 'paid', payMode);
    setPayInv(null);
  };

  return (
    <div className="space-y-5">
      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricTile
          label="Total Invoiced"
          value={formatINR(summary.totalBilled, true)}
          backdrop="billing"
          tone="green"
        />
        <MetricTile
          label="Collected"
          value={formatINR(summary.collected, true)}
          backdrop="completed"
          tone="green"
          valueClassName="!text-[#2FB463]"
        />
        <MetricTile
          label="Receivables"
          value={formatINR(summary.pending, true)}
          backdrop="calendar"
          tone="amber"
        />
        <MetricTile
          label="Overdue"
          value={formatINR(summary.overdue, true)}
          backdrop="pending"
          tone={summary.overdue > 0 ? 'red' : 'green'}
          valueClassName={summary.overdue > 0 ? '!text-[#FF4D50]' : '!text-[#2FB463]'}
        />
      </div>

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#86909C]">
          <ReceiptIndianRupee className="h-4 w-4 text-[#2FB463]" />
          <span>GST {db.settings.gstRatePercent}% · GSTIN: <span className="font-mono">{db.settings.gstin}</span></span>
        </div>
        {canManage && (
          <Button
            variant="primary"
            size="md"
            icon={<FilePlus2 className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Generate GST Invoice
          </Button>
        )}
      </div>

      {/* Invoices Table */}
      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[#262B31] text-[10px] font-mono uppercase tracking-[0.12em] text-[#86909C] bg-[#141618]">
                <th className="py-3 px-4 font-medium">Invoice #</th>
                <th className="py-3 px-4 font-medium">Customer / GSTIN</th>
                <th className="py-3 px-4 font-medium">Order Ref</th>
                <th className="py-3 px-4 font-medium text-right">Subtotal</th>
                <th className="py-3 px-4 font-medium text-right">GST (18%)</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22272D] text-xs">
              {db.invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#1B1E22] transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <p className="font-mono font-semibold text-[#F2F4F6]">{inv.invoiceNumber}</p>
                    <p className="text-[10px] font-mono text-[#6E7781] mt-0.5">
                      Due {formatShortDate(inv.dueDate)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#E5E9EE]">{inv.customerName}</p>
                    <p className="text-[10px] font-mono text-[#6E7781]">{inv.customerGstin}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[#C0C7D0] whitespace-nowrap">
                    {inv.salesOrderNumber}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#C0C7D0] whitespace-nowrap tabular-nums">
                    {formatINR(inv.subtotal)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#86909C] whitespace-nowrap tabular-nums">
                    {formatINR(inv.gstAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#F2F4F6] whitespace-nowrap tabular-nums">
                    {formatINR(inv.totalAmount)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <Badge tone={invoiceStatusTone(inv.status)} dot>
                      {inv.status}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Preview Invoice"
                        onClick={() => setPreviewInv(inv)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      {canManage && inv.status !== 'paid' && (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          onClick={() => setPayInv(inv)}
                        >
                          Mark Paid
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Generate Invoice Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate GST Tax Invoice"
        subtitle="Select an order and enter customer GSTIN."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="create-inv-form">
              Issue Invoice
            </Button>
          </>
        }
      >
        <form id="create-inv-form" onSubmit={handleGenerateInvoice} className="space-y-4">
          <Select
            label="Select Sales Order"
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
          >
            {(unbilledOrders.length > 0 ? unbilledOrders : db.salesOrders).map((so) => (
              <option key={so.id} value={so.id}>
                {so.orderNumber} · {so.customerName} ({formatINR(so.totalAmount)})
              </option>
            ))}
          </Select>
          <Input
            label="Customer GSTIN"
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
            placeholder="27AABCU9603R1ZM"
          />
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Record Payment · ${payInv?.invoiceNumber ?? ''}`}
        subtitle={payInv ? `${payInv.customerName} · ${formatINR(payInv.totalAmount)}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPayInv(null)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="pay-form">
              Confirm Payment
            </Button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleConfirmPayment} className="space-y-4">
          <Select
            label="Payment Mode"
            value={payMode}
            onChange={(e) => setPayMode(e.target.value as NonNullable<Invoice['paymentMode']>)}
          >
            <option>NEFT/RTGS</option>
            <option>UPI</option>
            <option>Bank Transfer</option>
            <option>Cheque</option>
          </Select>
        </form>
      </Modal>

      {/* Invoice Preview Modal */}
      <Modal
        open={Boolean(previewInv)}
        onClose={() => setPreviewInv(null)}
        title="Tax Invoice Preview"
        subtitle={previewInv?.invoiceNumber}
        size="lg"
        footer={
          <>
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print
            </Button>
            <Button variant="primary" onClick={() => setPreviewInv(null)}>
              Done
            </Button>
          </>
        }
      >
        {previewInv && (
          <div className="rounded-xl bg-[#121314] border border-[#2C3239] p-6 space-y-5 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#272C32] pb-4">
              <div>
                <p className="font-display text-lg font-bold text-[#F2F4F6]">
                  A-SHOP <span className="text-[#2FB463]">INDIA</span>
                </p>
                <p className="text-[#86909C] mt-1">{db.settings.plantName}</p>
                <p className="text-[#86909C]">{db.settings.location}</p>
                <p className="font-mono text-[#C0C7D0] mt-1">GSTIN: {db.settings.gstin}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-sm font-bold text-[#2FB463]">{previewInv.invoiceNumber}</p>
                <p className="text-[#86909C] mt-1">Issued: {formatShortDate(previewInv.issuedDate)}</p>
                <p className="text-[#86909C]">Due: {formatShortDate(previewInv.dueDate)}</p>
                <div className="mt-2">
                  <Badge tone={invoiceStatusTone(previewInv.status)} dot>
                    {previewInv.status.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-mono uppercase text-[#86909C]">Bill To</p>
                <p className="text-sm font-semibold text-[#F2F4F6] mt-1">{previewInv.customerName}</p>
                <p className="font-mono text-[#9AA4B0] mt-0.5">GSTIN: {previewInv.customerGstin}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-mono uppercase text-[#86909C]">Reference Order</p>
                <p className="font-mono text-sm text-[#F2F4F6] mt-1">{previewInv.salesOrderNumber}</p>
                {previewInv.paymentMode && (
                  <p className="text-[#2FB463] mt-0.5">Paid via {previewInv.paymentMode}</p>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-[#17191B] border border-[#272C32] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#86909C]">Taxable Subtotal</span>
                <span className="font-mono text-[#F2F4F6]">{formatINR(previewInv.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#86909C]">CGST + SGST ({db.settings.gstRatePercent}%)</span>
                <span className="font-mono text-[#C0C7D0]">{formatINR(previewInv.gstAmount)}</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-[#2A3038] text-sm font-bold">
                <span className="text-[#F2F4F6]">Grand Total</span>
                <span className="font-mono text-[#2FB463]">{formatINR(previewInv.totalAmount)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
