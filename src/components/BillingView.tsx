import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { apiFetch, formatCurrency, formatDateTime } from '../lib/api.ts';
import type {
  Admission,
  Bill,
  BillItem,
  BillItemCategory,
  Patient,
  Payment,
  PaymentMode,
  UserRole,
  WardBed,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

type HydratedBill = Bill & { items: BillItem[]; payments: Payment[] };

interface BillingViewProps {
  role: UserRole;
  patients: Patient[];
  admissions: Admission[];
  beds: WardBed[];
  bills: HydratedBill[];
  initialPatientId?: number | null;
  initialAdmissionId?: number | null;
  onRefresh: () => Promise<void>;
}

const CATEGORIES: BillItemCategory[] = [
  'Consultation',
  'Room/Bed',
  'Procedure',
  'Lab',
  'Pharmacy',
  'Other',
];

const PAYMENT_MODES: PaymentMode[] = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Insurance'];

export function BillingView({
  role,
  patients,
  admissions,
  beds,
  bills,
  initialPatientId,
  initialAdmissionId,
  onRefresh,
}: BillingViewProps) {
  const canCreateBill = role === 'ADMIN' || role === 'BILLING' || role === 'RECEPTION';
  const canRecordPayment = role === 'ADMIN' || role === 'BILLING' || role === 'RECEPTION';
  const canEditRates = role === 'ADMIN' || role === 'BILLING';
  const canAddCharge =
    role === 'ADMIN' ||
    role === 'BILLING' ||
    role === 'RECEPTION' ||
    role === 'DOCTOR' ||
    role === 'NURSE' ||
    role === 'LAB';

  const [selectedBillId, setSelectedBillId] = useState<number | null>(bills[0]?.id ?? null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Create Bill form
  const [showNewBill, setShowNewBill] = useState(Boolean(initialPatientId));
  const [newBillPatientId, setNewBillPatientId] = useState<string>(
    initialPatientId ? String(initialPatientId) : String(patients[0]?.id ?? '')
  );
  const [newBillAdmissionId, setNewBillAdmissionId] = useState<string>(
    initialAdmissionId ? String(initialAdmissionId) : ''
  );
  const [newBillDiscount, setNewBillDiscount] = useState('0');
  const [newBillTax, setNewBillTax] = useState('5');

  // Add charge line form
  const [itemCategory, setItemCategory] = useState<BillItemCategory>(
    role === 'LAB' ? 'Lab' : 'Room/Bed'
  );
  const [itemDesc, setItemDesc] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('1500');

  // Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [payRef, setPayRef] = useState('');

  // Rates edit
  const [editDiscount, setEditDiscount] = useState('0');
  const [editTax, setEditTax] = useState('5');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (initialPatientId) {
      setNewBillPatientId(String(initialPatientId));
      const existingBill = bills.find(
        (b) =>
          b.patientId === initialPatientId &&
          (initialAdmissionId ? b.admissionId === initialAdmissionId : true)
      );
      if (existingBill) {
        setSelectedBillId(existingBill.id);
        setShowNewBill(false);
      } else {
        setShowNewBill(true);
      }
    }
    if (initialAdmissionId) {
      setNewBillAdmissionId(String(initialAdmissionId));
    }
  }, [initialPatientId, initialAdmissionId]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills.filter((b) => {
      if (statusFilter !== 'All' && b.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      const pat = patients.find((p) => p.id === b.patientId);
      return (
        b.billNumber.toLowerCase().includes(q) ||
        (pat &&
          (pat.fullName.toLowerCase().includes(q) || pat.uhid.toLowerCase().includes(q)))
      );
    });
  }, [bills, patients, statusFilter, search]);

  const activeBill = useMemo(
    () => bills.find((b) => b.id === selectedBillId) ?? filteredBills[0] ?? null,
    [bills, filteredBills, selectedBillId]
  );

  React.useEffect(() => {
    if (activeBill) {
      setEditDiscount(String(activeBill.discountPercent));
      setEditTax(String(activeBill.taxPercent));
      setPayAmount(activeBill.balance > 0 ? String(activeBill.balance) : '');
    }
  }, [activeBill?.id, activeBill?.balance, activeBill?.discountPercent, activeBill?.taxPercent]);

  const patientAdmissions = useMemo(
    () => admissions.filter((a) => a.patientId === Number(newBillPatientId)),
    [admissions, newBillPatientId]
  );

  async function handleCreateBill(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const adm = admissions.find((a) => a.id === Number(newBillAdmissionId));
      const bed = adm ? beds.find((b) => b.id === adm.bedId) : null;
      const defaultItems = bed
        ? [
            {
              category: 'Room/Bed' as BillItemCategory,
              description: `${bed.wardName} (${bed.bedNumber}) — Room Charge`,
              quantity: 1,
              unitPrice: bed.dailyRate,
            },
          ]
        : [];
      const res = await apiFetch<{ bill: HydratedBill }>('/api/bills', {
        method: 'POST',
        body: JSON.stringify({
          patientId: Number(newBillPatientId),
          admissionId: newBillAdmissionId ? Number(newBillAdmissionId) : null,
          discountPercent: Number(newBillDiscount),
          taxPercent: Number(newBillTax),
          items: defaultItems,
        }),
      });
      setShowNewBill(false);
      setSelectedBillId(res.bill.id);
      setFeedback({
        type: 'success',
        text: `Created invoice ${res.bill.billNumber}.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create bill.',
      });
    }
  }

  async function handleAddCharge(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBill) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/bills/${activeBill.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          category: itemCategory,
          description: itemDesc,
          quantity: Number(itemQty),
          unitPrice: Number(itemPrice),
        }),
      });
      setItemDesc('');
      setItemQty('1');
      setFeedback({ type: 'success', text: 'Charge line added and totals recalculated.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add charge line.',
      });
    }
  }

  async function handleRemoveItem(itemId: number) {
    if (!activeBill) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/bills/${activeBill.id}/items/${itemId}`, { method: 'DELETE' });
      setFeedback({ type: 'success', text: 'Charge line removed.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to remove item.',
      });
    }
  }

  async function handleUpdateRates(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBill) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/bills/${activeBill.id}/rates`, {
        method: 'PATCH',
        body: JSON.stringify({
          discountPercent: Number(editDiscount),
          taxPercent: Number(editTax),
        }),
      });
      setFeedback({ type: 'success', text: 'Discount and tax rates updated.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update rates.',
      });
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBill) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/bills/${activeBill.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          mode: payMode,
          reference: payRef || `${payMode.toUpperCase()}-${Date.now().toString().slice(-6)}`,
        }),
      });
      setPayRef('');
      setFeedback({
        type: 'success',
        text: `Payment recorded for ${activeBill.billNumber}.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to record payment.',
      });
    }
  }

  function applyRoomPreset() {
    if (!activeBill) return;
    const adm = activeBill.admissionId
      ? admissions.find((a) => a.id === activeBill.admissionId)
      : admissions.find((a) => a.patientId === activeBill.patientId && a.status === 'Admitted');
    const bed = adm ? beds.find((b) => b.id === adm.bedId) : null;
    if (bed) {
      setItemCategory('Room/Bed');
      setItemDesc(`${bed.wardName} (${bed.bedNumber}) — Daily Bed Charge`);
      setItemQty('1');
      setItemPrice(String(bed.dailyRate));
    } else {
      setItemCategory('Room/Bed');
      setItemDesc('General Ward Room & Nursing Care');
      setItemQty('1');
      setItemPrice('1500');
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-3 text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, UHID, patient..."
              className="w-60 rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {['All', 'Unpaid', 'Partially Paid', 'Paid'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {canCreateBill && (
          <button
            type="button"
            onClick={() => setShowNewBill((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Itemised Bill
          </button>
        )}
      </div>

      {/* Create Bill Panel */}
      {showNewBill && canCreateBill && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Create Patient Invoice</h3>
          <form onSubmit={handleCreateBill} className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Patient *</label>
              <select
                required
                value={newBillPatientId}
                onChange={(e) => {
                  setNewBillPatientId(e.target.value);
                  setNewBillAdmissionId('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.uhid} — {p.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Link Admission (Optional)
              </label>
              <select
                value={newBillAdmissionId}
                onChange={(e) => setNewBillAdmissionId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">OPD / General Bill</option>
                {patientAdmissions.map((adm) => (
                  <option key={adm.id} value={adm.id}>
                    {adm.admissionCode} ({adm.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Disc %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={newBillDiscount}
                  onChange={(e) => setNewBillDiscount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tax %</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={newBillTax}
                  onChange={(e) => setNewBillTax(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={!newBillPatientId}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Create Bill
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bills List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Invoices ({filteredBills.length})
            </h2>
          </div>
          {filteredBills.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No invoices match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
              {filteredBills.map((bill) => {
                const pat = patients.find((p) => p.id === bill.patientId);
                const isSelected = activeBill?.id === bill.id;
                return (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={() => setSelectedBillId(bill.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {bill.billNumber}
                      </span>
                      <StatusBadge status={bill.paymentStatus} />
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900">
                      {pat?.fullName ?? `Patient #${bill.patientId}`}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                      <span>Total: {formatCurrency(bill.grandTotal)}</span>
                      <span className={bill.balance > 0 ? 'text-red-700 font-semibold' : 'text-emerald-700'}>
                        Due: {formatCurrency(bill.balance)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Bill Details */}
        <div className="lg:col-span-8 space-y-6">
          {!activeBill ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Select an invoice or create a new itemised bill.
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                {(() => {
                  const pat = patients.find((p) => p.id === activeBill.patientId);
                  const adm = activeBill.admissionId
                    ? admissions.find((a) => a.id === activeBill.admissionId)
                    : null;
                  return (
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <Receipt className="h-4 w-4 text-teal-700" />
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {activeBill.billNumber}
                          </span>
                          {adm && (
                            <span className="font-mono text-xs text-slate-500">
                              · {adm.admissionCode}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-1">
                          {pat?.fullName} <span className="font-mono text-xs text-teal-800">({pat?.uhid})</span>
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Created {formatDateTime(activeBill.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={activeBill.paymentStatus} />
                    </div>
                  );
                })()}

                {/* Charge Lines Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-3 text-right">Qty</th>
                        <th className="py-2 px-3 text-right">Unit Price</th>
                        <th className="py-2 px-3 text-right">Line Total</th>
                        {canEditRates && <th className="py-2 px-3 w-10"></th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {activeBill.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={canEditRates ? 6 : 5}
                            className="py-6 text-center text-slate-500"
                          >
                            No charge items added yet. Add Room/Bed, Consultation, Lab, or Pharmacy charges below.
                          </td>
                        </tr>
                      ) : (
                        activeBill.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                              {item.category}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{item.description}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatCurrency(item.unitPrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatCurrency(item.lineTotal)}
                            </td>
                            {canEditRates && (
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  className="text-slate-400 hover:text-red-700 cursor-pointer"
                                  aria-label="Remove charge item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Add Charge Line Form */}
                {canAddCharge && (
                  <form
                    onSubmit={handleAddCharge}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-800">Add Charge Line</h4>
                      <button
                        type="button"
                        onClick={applyRoomPreset}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                      >
                        Prefill Room/Bed Rate
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <select
                        value={itemCategory}
                        onChange={(e) => setItemCategory(e.target.value as BillItemCategory)}
                        className="sm:col-span-3 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={itemDesc}
                        onChange={(e) => setItemDesc(e.target.value)}
                        placeholder="Charge description (e.g. CBC Lab Panel)"
                        className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min="1"
                        required
                        value={itemQty}
                        onChange={(e) => setItemQty(e.target.value)}
                        placeholder="Qty"
                        className="sm:col-span-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={itemPrice}
                        onChange={(e) => setItemPrice(e.target.value)}
                        placeholder="Rate"
                        className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        Add Line
                      </button>
                    </div>
                  </form>
                )}

                {/* Totals Breakdown & Discount/Tax Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  {canEditRates ? (
                    <form
                      onSubmit={handleUpdateRates}
                      className="rounded-lg border border-slate-200 p-4 space-y-3 self-start"
                    >
                      <h4 className="text-xs font-semibold text-slate-800">
                        Discount &amp; Tax Configuration
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-600 mb-1">
                            Discount (%)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={editDiscount}
                            onChange={(e) => setEditDiscount(e.target.value)}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-600 mb-1">Tax (%)</label>
                          <input
                            type="number"
                            min="0"
                            max="50"
                            step="0.5"
                            value={editTax}
                            onChange={(e) => setEditTax(e.target.value)}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Recalculate Totals
                      </button>
                    </form>
                  ) : (
                    <div />
                  )}

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs font-mono tabular-nums">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatCurrency(activeBill.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Discount ({activeBill.discountPercent}%)</span>
                      <span>- {formatCurrency(activeBill.discountAmount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({activeBill.taxPercent}%)</span>
                      <span>+ {formatCurrency(activeBill.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Grand Total</span>
                      <span>{formatCurrency(activeBill.grandTotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Paid Amount</span>
                      <span>{formatCurrency(activeBill.paidAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-slate-200">
                      <span className="text-slate-900">Outstanding Balance</span>
                      <span className={activeBill.balance > 0 ? 'text-red-700' : 'text-emerald-700'}>
                        {formatCurrency(activeBill.balance)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Record Payment & Payment History */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-teal-700" />
                  <h4 className="text-sm font-semibold text-slate-900">
                    Payments &amp; Settlement ({activeBill.payments.length})
                  </h4>
                </div>

                {canRecordPayment && activeBill.balance > 0 && (
                  <form
                    onSubmit={handleRecordPayment}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-lg border border-slate-200 bg-slate-50/70"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Amount (INR) *
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        max={activeBill.balance}
                        step="0.01"
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Payment Mode *
                      </label>
                      <select
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Transaction Reference
                      </label>
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="UPI / Card / Receipt Ref"
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-end">
                      <button
                        type="submit"
                        className="w-full rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        Record Pay
                      </button>
                    </div>
                  </form>
                )}

                {activeBill.payments.length === 0 ? (
                  <p className="text-xs text-slate-500">No payments recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {activeBill.payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-4 py-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{p.mode}</span>
                          <span className="text-slate-500 ml-2 font-mono">{p.reference}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-slate-500">{formatDateTime(p.paidAt)}</span>
                          <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                            {formatCurrency(p.amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
