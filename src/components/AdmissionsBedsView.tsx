import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, BedDouble, Plus, Receipt, UserCheck } from 'lucide-react';
import { apiFetch, formatCurrency, formatDateTime } from '../lib/api.ts';
import type {
  Admission,
  BedStatus,
  BedType,
  Doctor,
  Patient,
  UserRole,
  WardBed,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface AdmissionsBedsViewProps {
  role: UserRole;
  patients: Patient[];
  doctors: Doctor[];
  beds: WardBed[];
  admissions: Admission[];
  initialPatientId?: number | null;
  initialDoctorId?: number | null;
  onRefresh: () => Promise<void>;
  onOpenBilling: (patientId: number, admissionId: number) => void;
  onOpenDischarge: (admissionId: number) => void;
}

export function AdmissionsBedsView({
  role,
  patients,
  doctors,
  beds,
  admissions,
  initialPatientId,
  initialDoctorId,
  onRefresh,
  onOpenBilling,
  onOpenDischarge,
}: AdmissionsBedsViewProps) {
  const canAdmit = role === 'ADMIN' || role === 'RECEPTION' || role === 'DOCTOR';
  const canManageBedStatus = role === 'ADMIN' || role === 'NURSE' || role === 'RECEPTION';
  const isAdmin = role === 'ADMIN';

  const [patientId, setPatientId] = useState<string>(
    initialPatientId ? String(initialPatientId) : ''
  );
  const [doctorId, setDoctorId] = useState<string>(
    initialDoctorId ? String(initialDoctorId) : String(doctors[0]?.id ?? '')
  );
  const [bedId, setBedId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [admitting, setAdmitting] = useState(false);

  const [bedFilter, setBedFilter] = useState<string>('All');
  const [transferringId, setTransferringId] = useState<number | null>(null);
  const [transferBedId, setTransferBedId] = useState<string>('');

  const [showAddBed, setShowAddBed] = useState(false);
  const [newBed, setNewBed] = useState({
    wardName: 'General Ward B',
    roomNumber: 'GW-103',
    bedNumber: '',
    bedType: 'General' as BedType,
    dailyRate: '1500',
  });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (initialPatientId) setPatientId(String(initialPatientId));
    if (initialDoctorId) setDoctorId(String(initialDoctorId));
  }, [initialPatientId, initialDoctorId]);

  const availableBeds = useMemo(() => beds.filter((b) => b.status === 'Available'), [beds]);
  const activeAdmissions = useMemo(
    () => admissions.filter((a) => a.status === 'Admitted'),
    [admissions]
  );

  const filteredBeds = useMemo(() => {
    if (bedFilter === 'All') return beds;
    return beds.filter((b) => b.status === bedFilter);
  }, [beds, bedFilter]);

  async function handleAdmit(e: React.FormEvent) {
    e.preventDefault();
    setAdmitting(true);
    setFeedback(null);
    try {
      const selectedDoc = doctors.find((d) => d.id === Number(doctorId));
      const res = await apiFetch<{ admission: Admission }>('/api/admissions', {
        method: 'POST',
        body: JSON.stringify({
          patientId: Number(patientId),
          doctorId: Number(doctorId),
          bedId: Number(bedId),
          department: selectedDoc?.department,
          reason,
        }),
      });
      setReason('');
      setBedId('');
      setFeedback({
        type: 'success',
        text: `Admission ${res.admission.admissionCode} created and bed marked Occupied.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to admit patient.',
      });
    } finally {
      setAdmitting(false);
    }
  }

  async function handleBedStatusChange(id: number, status: BedStatus) {
    setFeedback(null);
    try {
      await apiFetch(`/api/beds/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'success', text: `Bed status updated to ${status}.` });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update bed status.',
      });
    }
  }

  async function handleTransfer(admId: number) {
    if (!transferBedId) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/admissions/${admId}/bed`, {
        method: 'PATCH',
        body: JSON.stringify({ bedId: Number(transferBedId) }),
      });
      setTransferringId(null);
      setTransferBedId('');
      setFeedback({ type: 'success', text: 'Patient transferred to new bed.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Bed transfer failed.',
      });
    }
  }

  async function handleCreateBed(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/beds', {
        method: 'POST',
        body: JSON.stringify({
          ...newBed,
          dailyRate: Number(newBed.dailyRate),
        }),
      });
      setShowAddBed(false);
      setNewBed({
        wardName: 'General Ward B',
        roomNumber: 'GW-103',
        bedNumber: '',
        bedType: 'General',
        dailyRate: '1500',
      });
      setFeedback({ type: 'success', text: 'New ward bed created.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add bed.',
      });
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

      {/* Admit Patient & Allocate Bed */}
      {canAdmit && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <BedDouble className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              IPD Admission &amp; Bed Allocation
            </h2>
          </div>

          <form onSubmit={handleAdmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Patient *</label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => {
                  const alreadyIn = activeAdmissions.some((a) => a.patientId === p.id);
                  return (
                    <option key={p.id} value={p.id} disabled={alreadyIn}>
                      {p.uhid} — {p.fullName} {alreadyIn ? '(Already Admitted)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Attending Doctor *
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="">Select doctor...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Allocate Available Bed * ({availableBeds.length} open)
              </label>
              <select
                required
                value={bedId}
                onChange={(e) => setBedId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="">Select available bed...</option>
                {beds.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.status !== 'Available'}>
                    {b.bedNumber} · {b.wardName} ({b.bedType} · {formatCurrency(b.dailyRate)}/day) —{' '}
                    {b.status}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={admitting || !patientId || !doctorId || !bedId}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {admitting ? 'Admitting...' : 'Admit & Assign'}
              </button>
            </div>

            <div className="md:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reason for Admission *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Inpatient monitoring for acute pneumonia and IV antibiotics"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
          </form>
        </div>
      )}

      {/* Current Inpatients */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Current Inpatients ({activeAdmissions.length})
            </h2>
            <p className="text-xs text-slate-500">
              Active admissions with allocated beds and quick access to billing or discharge.
            </p>
          </div>
        </div>

        {activeAdmissions.length === 0 ? (
          <div className="py-10 px-6 text-center text-sm text-slate-500">
            No active inpatients at the moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Admission</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Bed</th>
                  <th className="py-2.5 px-4">Attending Doctor</th>
                  <th className="py-2.5 px-4">Admitted At</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activeAdmissions.map((adm) => {
                  const pat = patients.find((p) => p.id === adm.patientId);
                  const doc = doctors.find((d) => d.id === adm.doctorId);
                  const bed = beds.find((b) => b.id === adm.bedId);
                  return (
                    <tr key={adm.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        <div>{adm.admissionCode}</div>
                        <div className="mt-1">
                          <StatusBadge status={adm.status} />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{pat?.fullName}</div>
                        <div className="font-mono text-xs text-slate-500">{pat?.uhid}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{adm.reason}</div>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <div className="font-mono font-semibold text-teal-800">
                          {bed?.bedNumber ?? `Bed #${adm.bedId}`}
                        </div>
                        <div className="text-slate-500">
                          {bed?.wardName} · {bed ? formatCurrency(bed.dailyRate) : ''}/day
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-900">{doc?.name}</div>
                        <div className="text-slate-500">{adm.department}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(adm.admissionAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {transferringId === adm.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={transferBedId}
                              onChange={(e) => setTransferBedId(e.target.value)}
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="">Pick available bed...</option>
                              {availableBeds.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.bedNumber} ({b.wardName})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleTransfer(adm.id)}
                              className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                            >
                              Move
                            </button>
                            <button
                              type="button"
                              onClick={() => setTransferringId(null)}
                              className="text-xs text-slate-500 px-1.5 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {canManageBedStatus && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTransferringId(adm.id);
                                  setTransferBedId('');
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                                Transfer Bed
                              </button>
                            )}
                            {(role === 'ADMIN' || role === 'BILLING' || role === 'RECEPTION') && (
                              <button
                                type="button"
                                onClick={() => onOpenBilling(adm.patientId, adm.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Receipt className="h-3.5 w-3.5" />
                                Billing
                              </button>
                            )}
                            {canAdmit && (
                              <button
                                type="button"
                                onClick={() => onOpenDischarge(adm.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Discharge
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ward & Bed Inventory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Wards, Rooms &amp; Bed Status ({beds.length})
            </h2>
            <p className="text-xs text-slate-500">
              Occupied beds cannot be manually overridden or assigned until patient discharge.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {['All', 'Available', 'Occupied', 'Cleaning', 'Maintenance'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBedFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    bedFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddBed((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bed
              </button>
            )}
          </div>
        </div>

        {showAddBed && isAdmin && (
          <form
            onSubmit={handleCreateBed}
            className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <input
              type="text"
              required
              value={newBed.wardName}
              onChange={(e) => setNewBed({ ...newBed, wardName: e.target.value })}
              placeholder="Ward Name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={newBed.roomNumber}
              onChange={(e) => setNewBed({ ...newBed, roomNumber: e.target.value })}
              placeholder="Room (GW-103)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={newBed.bedNumber}
              onChange={(e) => setNewBed({ ...newBed, bedNumber: e.target.value })}
              placeholder="Bed # (GW-103-A)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={newBed.bedType}
              onChange={(e) => setNewBed({ ...newBed, bedType: e.target.value as BedType })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="General">General</option>
              <option value="Semi-Private">Semi-Private</option>
              <option value="Private">Private</option>
              <option value="ICU">ICU</option>
            </select>
            <input
              type="number"
              min="0"
              required
              value={newBed.dailyRate}
              onChange={(e) => setNewBed({ ...newBed, dailyRate: e.target.value })}
              placeholder="Daily Rate"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Create Bed
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Bed Number</th>
                <th className="py-2.5 px-4">Ward &amp; Room</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4 text-right">Daily Rate</th>
                <th className="py-2.5 px-4">Status / Occupant</th>
                {canManageBedStatus && <th className="py-2.5 px-4 text-right">Housekeeping</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredBeds.map((bed) => {
                const occupantAdm = activeAdmissions.find((a) => a.bedId === bed.id);
                const occupantPat = occupantAdm
                  ? patients.find((p) => p.id === occupantAdm.patientId)
                  : null;
                return (
                  <tr key={bed.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                      {bed.bedNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {bed.wardName} · Room {bed.roomNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{bed.bedType}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {formatCurrency(bed.dailyRate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={bed.status} />
                        {occupantPat && (
                          <span className="text-xs text-slate-600">
                            {occupantPat.fullName} ({occupantPat.uhid})
                          </span>
                        )}
                      </div>
                    </td>
                    {canManageBedStatus && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {bed.status === 'Occupied' ? (
                          <span className="text-xs text-slate-400">Locked to inpatient</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {bed.status !== 'Available' && (
                              <button
                                type="button"
                                onClick={() => handleBedStatusChange(bed.id, 'Available')}
                                className="rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                              >
                                Mark Available
                              </button>
                            )}
                            {bed.status === 'Available' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleBedStatusChange(bed.id, 'Cleaning')}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Cleaning
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleBedStatusChange(bed.id, 'Maintenance')}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Maintenance
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
