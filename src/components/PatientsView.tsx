import React, { useState } from 'react';
import { Edit3, FileText, Plus, Search, UserPlus, X } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate, formatDateTime } from '../lib/api.ts';
import type { Gender, Patient, PatientProfileData, UserRole } from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface PatientsViewProps {
  role: UserRole;
  patients: Patient[];
  onRefresh: () => Promise<void>;
  onBookAppointment: (patientId: number) => void;
  onAdmitPatient: (patientId: number) => void;
  selectedProfileId: number | null;
  onSelectProfileId: (id: number | null) => void;
}

const EMPTY_FORM = {
  fullName: '',
  dob: '1990-01-01',
  gender: 'Male' as Gender,
  phone: '',
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  bloodGroup: 'O+',
};

export function PatientsView({
  role,
  patients,
  onRefresh,
  onBookAppointment,
  onAdmitPatient,
  selectedProfileId,
  onSelectProfileId,
}: PatientsViewProps) {
  const canEdit = role === 'ADMIN' || role === 'RECEPTION';
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [profile, setProfile] = useState<PatientProfileData | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  React.useEffect(() => {
    if (!selectedProfileId) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    apiFetch<PatientProfileData>(`/api/patients/${selectedProfileId}/profile`)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({
            type: 'error',
            text: err instanceof Error ? err.message : 'Failed to load patient profile.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProfileId]);

  const filtered = patients.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.uhid.toLowerCase().includes(q) ||
      p.fullName.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q)
    );
  });

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setFeedback(null);
  }

  function openEdit(p: Patient) {
    setEditingId(p.id);
    setForm({
      fullName: p.fullName,
      dob: p.dob,
      gender: p.gender,
      phone: p.phone,
      address: p.address,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      bloodGroup: p.bloodGroup,
    });
    setShowForm(true);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      if (editingId) {
        const res = await apiFetch<{ patient: Patient }>(`/api/patients/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setFeedback({
          type: 'success',
          text: `Updated patient record for ${res.patient.fullName} (${res.patient.uhid}).`,
        });
      } else {
        const res = await apiFetch<{ patient: Patient }>('/api/patients', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setFeedback({
          type: 'success',
          text: `Registered ${res.patient.fullName} with generated ${res.patient.uhid}.`,
        });
        onSelectProfileId(res.patient.id);
      }
      setShowForm(false);
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save patient record.',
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

      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by UHID, full name, or phone..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Register Patient
          </button>
        )}
      </div>

      {/* Registration / Edit Form */}
      {showForm && canEdit && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Update Patient Record' : 'New Patient Registration'}
              </h3>
              <p className="text-xs text-slate-500">
                {editingId
                  ? 'Modify demographic or emergency contact fields.'
                  : 'A unique UHID is automatically generated upon registration.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Kavita Kulkarni"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth *</label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gender *</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91-98450-00000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Residential Address *</label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street, Locality, City"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency Contact Name *
              </label>
              <input
                type="text"
                required
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                placeholder="Relative / Guardian"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency Contact Phone *
              </label>
              <input
                type="tel"
                required
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                placeholder="+91-98450-00001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Register Patient'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Split: Directory Table + Patient Profile */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`${selectedProfileId ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Patient Directory ({filtered.length})
            </h2>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700">No patients found.</p>
              {canEdit && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Register First Patient
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">UHID</th>
                    <th className="py-2.5 px-4">Patient Details</th>
                    <th className="py-2.5 px-4">Phone</th>
                    <th className="py-2.5 px-4">Emergency Contact</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((p) => {
                    const isSelected = selectedProfileId === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {p.uhid}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{p.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {p.age} yrs · {p.gender} · Blood {p.bloodGroup}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {p.phone}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{p.emergencyContactName}</div>
                          <div className="font-mono text-slate-500">{p.emergencyContactPhone}</div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectProfileId(p.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Profile
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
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
        </div>

        {/* Patient Longitudinal Profile Panel */}
        {selectedProfileId && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            {profileLoading || !profile ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Loading patient clinical record...
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="font-mono text-xs font-semibold text-teal-800">
                      {profile.patient.uhid}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                      {profile.patient.fullName}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      {profile.patient.age} yrs · {profile.patient.gender} · DOB{' '}
                      {formatDate(profile.patient.dob)} · Blood {profile.patient.bloodGroup}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{profile.patient.address}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProfileId(null)}
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Close profile"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onBookAppointment(profile.patient.id)}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      Book OPD Appointment
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdmitPatient(profile.patient.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Admit to IPD
                    </button>
                  </div>
                )}

                {/* History sections */}
                <div className="space-y-4 text-xs">
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">
                      Appointments ({profile.appointments.length})
                    </h4>
                    {profile.appointments.length === 0 ? (
                      <p className="text-slate-500">No appointments recorded.</p>
                    ) : (
                      <div className="space-y-2">
                        {profile.appointments.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-medium text-slate-900">
                                {a.department} · {a.appointmentDate} at {a.timeSlot}
                              </div>
                              <div className="text-slate-500">{a.reason}</div>
                            </div>
                            <StatusBadge status={a.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">
                      Consultations ({profile.consultations.length})
                    </h4>
                    {profile.consultations.length === 0 ? (
                      <p className="text-slate-500">No consultations recorded.</p>
                    ) : (
                      <div className="space-y-2">
                        {profile.consultations.map((c) => (
                          <div key={c.id} className="rounded-lg border border-slate-200 px-3 py-2">
                            <div className="font-semibold text-slate-900">
                              Diagnosis: {c.diagnosis}
                            </div>
                            <div className="text-slate-600 mt-0.5">{c.visitNotes}</div>
                            {c.prescriptions.length > 0 && (
                              <div className="mt-1.5 text-slate-500">
                                Rx:{' '}
                                {c.prescriptions
                                  .map((rx) => `${rx.medicineName} (${rx.dosage})`)
                                  .join(', ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">
                      Admissions &amp; Discharges ({profile.admissions.length})
                    </h4>
                    {profile.admissions.length === 0 ? (
                      <p className="text-slate-500">No IPD admissions recorded.</p>
                    ) : (
                      <div className="space-y-2">
                        {profile.admissions.map((adm) => {
                          const dis = profile.discharges.find((d) => d.admissionId === adm.id);
                          return (
                            <div key={adm.id} className="rounded-lg border border-slate-200 px-3 py-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-slate-900">
                                  {adm.admissionCode}
                                </span>
                                <StatusBadge status={adm.status} />
                              </div>
                              <div className="text-slate-600 mt-1">
                                {adm.department} · Admitted {formatDateTime(adm.admissionAt)}
                              </div>
                              {dis && (
                                <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-slate-700">
                                  Discharged {formatDateTime(dis.dischargeAt)} · {dis.finalDiagnosis} (
                                  {dis.finalStatus})
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-slate-900 mb-2">
                      Billing History ({profile.bills.length})
                    </h4>
                    {profile.bills.length === 0 ? (
                      <p className="text-slate-500">No invoices generated.</p>
                    ) : (
                      <div className="space-y-2">
                        {profile.bills.map((b) => (
                          <div
                            key={b.id}
                            className="rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-mono font-semibold text-slate-900">
                                {b.billNumber}
                              </div>
                              <div className="text-slate-600 tabular-nums">
                                Total {formatCurrency(b.grandTotal)} · Balance{' '}
                                {formatCurrency(b.balance)}
                              </div>
                            </div>
                            <StatusBadge status={b.paymentStatus} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
