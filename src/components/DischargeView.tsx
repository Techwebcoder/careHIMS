import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Receipt, ShieldAlert } from 'lucide-react';
import { apiFetch, formatCurrency, formatDateTime } from '../lib/api.ts';
import type {
  Admission,
  Bill,
  BillItem,
  Discharge,
  Doctor,
  Patient,
  Payment,
  UserRole,
  WardBed,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface DischargeViewProps {
  role: UserRole;
  patients: Patient[];
  doctors: Doctor[];
  beds: WardBed[];
  admissions: Admission[];
  bills: Array<Bill & { items: BillItem[]; payments: Payment[] }>;
  discharges: Discharge[];
  initialAdmissionId?: number | null;
  onRefresh: () => Promise<void>;
  onOpenBilling: (patientId: number, admissionId: number) => void;
}

export function DischargeView({
  role,
  patients,
  doctors,
  beds,
  admissions,
  bills,
  discharges,
  initialAdmissionId,
  onRefresh,
  onOpenBilling,
}: DischargeViewProps) {
  const canDischarge = role === 'ADMIN' || role === 'DOCTOR' || role === 'RECEPTION';
  const isAdmin = role === 'ADMIN';

  const activeAdmissions = useMemo(
    () => admissions.filter((a) => a.status === 'Admitted'),
    [admissions]
  );

  const [selectedAdmissionId, setSelectedAdmissionId] = useState<string>(
    initialAdmissionId
      ? String(initialAdmissionId)
      : activeAdmissions[0]
      ? String(activeAdmissions[0].id)
      : ''
  );

  const [finalDiagnosis, setFinalDiagnosis] = useState('');
  const [summary, setSummary] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });

  const [adminOverride, setAdminOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [confirmOverrideChecked, setConfirmOverrideChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (initialAdmissionId) {
      setSelectedAdmissionId(String(initialAdmissionId));
    } else if (!selectedAdmissionId && activeAdmissions[0]) {
      setSelectedAdmissionId(String(activeAdmissions[0].id));
    }
  }, [initialAdmissionId, activeAdmissions.length]);

  const activeAdmission = useMemo(
    () => activeAdmissions.find((a) => a.id === Number(selectedAdmissionId)) ?? null,
    [activeAdmissions, selectedAdmissionId]
  );

  const financialSummary = useMemo(() => {
    if (!activeAdmission) return { totalBilled: 0, totalPaid: 0, outstanding: 0, linkedBills: [] as Bill[] };
    const linkedBills = bills.filter(
      (b) =>
        b.admissionId === activeAdmission.id ||
        (b.admissionId === null && b.patientId === activeAdmission.patientId && b.balance > 0)
    );
    const totalBilled = linkedBills.reduce((s, b) => s + b.grandTotal, 0);
    const totalPaid = linkedBills.reduce((s, b) => s + b.paidAmount, 0);
    const outstanding = linkedBills.reduce((s, b) => s + b.balance, 0);
    return { totalBilled, totalPaid, outstanding, linkedBills };
  }, [activeAdmission, bills]);

  async function handleFinalizeDischarge(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAdmission) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ discharge: Discharge }>('/api/discharges', {
        method: 'POST',
        body: JSON.stringify({
          admissionId: activeAdmission.id,
          finalDiagnosis,
          summary,
          advice,
          followUpDate,
          adminOverride: isAdmin && adminOverride,
          overrideReason: isAdmin && adminOverride ? overrideReason : undefined,
        }),
      });
      setFinalDiagnosis('');
      setSummary('');
      setAdvice('');
      setAdminOverride(false);
      setOverrideReason('');
      setConfirmOverrideChecked(false);
      setSelectedAdmissionId('');
      setFeedback({
        type: 'success',
        text: `Discharge ${res.discharge.finalStatus} for ${activeAdmission.admissionCode}. Bed released to Available.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to finalize discharge.',
      });
    } finally {
      setSubmitting(false);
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

      {/* Initiate Discharge Form */}
      {canDischarge && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Initiate &amp; Finalize IPD Discharge
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Requires settled billing dues (or an audited Admin override). Finalizing automatically releases the allocated bed to Available.
            </p>
          </div>

          {activeAdmissions.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
              There are no active IPD admissions waiting for discharge.
            </div>
          ) : (
            <form onSubmit={handleFinalizeDischarge} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Active Inpatient Admission *
                  </label>
                  <select
                    required
                    value={selectedAdmissionId}
                    onChange={(e) => {
                      setSelectedAdmissionId(e.target.value);
                      setAdminOverride(false);
                      setOverrideReason('');
                      setConfirmOverrideChecked(false);
                      setFeedback(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Choose inpatient...</option>
                    {activeAdmissions.map((adm) => {
                      const pat = patients.find((p) => p.id === adm.patientId);
                      const bed = beds.find((b) => b.id === adm.bedId);
                      return (
                        <option key={adm.id} value={adm.id}>
                          {adm.admissionCode} — {pat?.fullName} ({pat?.uhid}) · Bed {bed?.bedNumber}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Follow-Up Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Financial Clearance Box */}
              {activeAdmission && (
                <div
                  className={`rounded-lg border p-4 ${
                    financialSummary.outstanding > 0
                      ? 'border-red-200 bg-red-50/70'
                      : 'border-emerald-200 bg-emerald-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {financialSummary.outstanding > 0 ? (
                        <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                      )}
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {financialSummary.outstanding > 0
                            ? `Financial Clearance Pending: ${formatCurrency(financialSummary.outstanding)} Due`
                            : 'Financial Clearance Verified — Zero Pending Dues'}
                        </div>
                        <div className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                          Total Billed: {formatCurrency(financialSummary.totalBilled)} · Paid:{' '}
                          {formatCurrency(financialSummary.totalPaid)} · Balance:{' '}
                          {formatCurrency(financialSummary.outstanding)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenBilling(activeAdmission.patientId, activeAdmission.id)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Open Billing &amp; Settle
                    </button>
                  </div>

                  {/* Admin Override Section */}
                  {financialSummary.outstanding > 0 && isAdmin && (
                    <div className="mt-4 pt-3 border-t border-red-200 space-y-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={adminOverride}
                          onChange={(e) => {
                            setAdminOverride(e.target.checked);
                            setConfirmOverrideChecked(false);
                          }}
                          className="rounded border-slate-300"
                        />
                        <ShieldAlert className="h-4 w-4 text-amber-700" />
                        Authorize Admin Discharge Override (Audited)
                      </label>

                      {adminOverride && (
                        <div className="space-y-2.5 pl-6">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Mandatory Audit Reason *
                            </label>
                            <input
                              type="text"
                              required
                              minLength={5}
                              value={overrideReason}
                              onChange={(e) => setOverrideReason(e.target.value)}
                              placeholder="e.g. Corporate TPA credit letter approved; balance to be settled by insurer"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            />
                          </div>
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              required
                              checked={confirmOverrideChecked}
                              onChange={(e) => setConfirmOverrideChecked(e.target.checked)}
                            />
                            I confirm this discharge override will be permanently recorded in the audit log.
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Final Diagnosis *
                  </label>
                  <input
                    type="text"
                    required
                    value={finalDiagnosis}
                    onChange={(e) => setFinalDiagnosis(e.target.value)}
                    placeholder="e.g. Stabilized hypertension, normal sinus rhythm"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Discharge Advice &amp; Medications *
                  </label>
                  <input
                    type="text"
                    required
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    placeholder="Low-sodium diet, continue prescribed antihypertensives"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Clinical Discharge Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Hospital course, treatment response, condition at discharge..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={submitting || !activeAdmission}
                  className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Finalizing...' : 'Finalize Discharge & Release Bed'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Discharge History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Completed Discharges ({discharges.length})
          </h3>
        </div>

        {discharges.length === 0 ? (
          <div className="py-10 px-6 text-center text-sm text-slate-500">
            No patients have been discharged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Admission</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Diagnosis &amp; Summary</th>
                  <th className="py-2.5 px-4">Discharged At</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {discharges.map((dis) => {
                  const adm = admissions.find((a) => a.id === dis.admissionId);
                  const pat = patients.find((p) => p.id === dis.patientId);
                  const doc = adm ? doctors.find((d) => d.id === adm.doctorId) : null;
                  return (
                    <tr key={dis.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {adm?.admissionCode ?? `ADM #${dis.admissionId}`}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{pat?.fullName}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {pat?.uhid} {doc ? `· ${doc.name}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 max-w-md">
                        <div className="font-semibold text-slate-900">{dis.finalDiagnosis}</div>
                        <div className="text-slate-600 mt-0.5">{dis.summary}</div>
                        {dis.adminOverride && dis.overrideReason && (
                          <div className="mt-1 text-amber-800 font-medium">
                            Override by {dis.overrideByName}: {dis.overrideReason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(dis.dischargeAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={dis.finalStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
