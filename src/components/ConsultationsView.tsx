import React, { useMemo, useState } from 'react';
import { BedDouble, Plus, Stethoscope, Trash2, UserCheck } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api.ts';
import type {
  Appointment,
  Consultation,
  Doctor,
  Patient,
  PrescriptionItem,
  UserPublic,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface ConsultationsViewProps {
  currentUser: UserPublic;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  consultations: Consultation[];
  initialAppointmentId?: number | null;
  onRefresh: () => Promise<void>;
  onRecommendAdmission: (patientId: number, doctorId: number) => void;
}

const EMPTY_RX: PrescriptionItem = {
  medicineName: '',
  dosage: '',
  frequency: '1-0-1',
  duration: '5 days',
  instructions: 'After food',
};

export function ConsultationsView({
  currentUser,
  patients,
  doctors,
  appointments,
  consultations,
  initialAppointmentId,
  onRefresh,
  onRecommendAdmission,
}: ConsultationsViewProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const canConsult = currentUser.role === 'ADMIN' || currentUser.role === 'DOCTOR';

  const [subTab, setSubTab] = useState<'workspace' | 'doctors'>('workspace');
  const [selectedApptId, setSelectedApptId] = useState<number | null>(initialAppointmentId ?? null);

  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([{ ...EMPTY_RX }]);
  const [saving, setSaving] = useState(false);

  // Doctor profile creation (Admin only)
  const [showDocForm, setShowDocForm] = useState(false);
  const [docForm, setDocForm] = useState({
    name: '',
    department: 'General Medicine',
    speciality: '',
    qualification: 'MBBS, MD',
    phone: '',
    consultationFee: '700',
    availabilityDays: 'Mon - Sat',
    availabilityHours: '09:00 AM - 04:00 PM',
  });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const visibleAppointments = useMemo(() => {
    const activeOnes = appointments.filter((a) => a.status !== 'Cancelled');
    if (currentUser.role === 'DOCTOR' && currentUser.doctorId) {
      return activeOnes;
    }
    return activeOnes;
  }, [appointments, currentUser]);

  const activeAppt = useMemo(
    () => visibleAppointments.find((a) => a.id === selectedApptId) ?? visibleAppointments[0] ?? null,
    [visibleAppointments, selectedApptId]
  );

  React.useEffect(() => {
    if (initialAppointmentId) {
      setSelectedApptId(initialAppointmentId);
      setSubTab('workspace');
    }
  }, [initialAppointmentId]);

  React.useEffect(() => {
    if (!activeAppt) return;
    const existing = consultations.find((c) => c.appointmentId === activeAppt.id);
    if (existing) {
      setSymptoms(existing.symptoms);
      setDiagnosis(existing.diagnosis);
      setVisitNotes(existing.visitNotes);
      setAdvice(existing.advice);
      setPrescriptions(
        existing.prescriptions.length > 0 ? existing.prescriptions : [{ ...EMPTY_RX }]
      );
    } else {
      setSymptoms(activeAppt.reason);
      setDiagnosis('');
      setVisitNotes('');
      setAdvice('');
      setPrescriptions([{ ...EMPTY_RX }]);
    }
  }, [activeAppt?.id, consultations]);

  function updateRx(idx: number, field: keyof PrescriptionItem, value: string) {
    setPrescriptions((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  async function handleSaveConsultation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAppt) return;
    setSaving(true);
    setFeedback(null);
    try {
      const cleanedRx = prescriptions.filter((rx) => rx.medicineName.trim().length > 0);
      await apiFetch('/api/consultations', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: activeAppt.id,
          symptoms,
          diagnosis,
          visitNotes,
          advice,
          prescriptions: cleanedRx,
          completeAppointment: true,
        }),
      });
      setFeedback({
        type: 'success',
        text: `Consultation saved and appointment #${activeAppt.id} marked Completed.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save consultation.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateDoctor(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/api/doctors', {
        method: 'POST',
        body: JSON.stringify({
          ...docForm,
          consultationFee: Number(docForm.consultationFee),
        }),
      });
      setShowDocForm(false);
      setDocForm({
        name: '',
        department: 'General Medicine',
        speciality: '',
        qualification: 'MBBS, MD',
        phone: '',
        consultationFee: '700',
        availabilityDays: 'Mon - Sat',
        availabilityHours: '09:00 AM - 04:00 PM',
      });
      setFeedback({ type: 'success', text: 'Doctor profile created.' });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create doctor.',
      });
    }
  }

  async function handleToggleDoctor(doc: Doctor) {
    try {
      await apiFetch(`/api/doctors/${doc.id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: !doc.active }),
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update doctor availability.',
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

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('workspace')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              subTab === 'workspace'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Consultation Workspace
          </button>
          <button
            type="button"
            onClick={() => setSubTab('doctors')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              subTab === 'doctors'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Doctor Roster ({doctors.length})
          </button>
        </div>

        {subTab === 'doctors' && isAdmin && (
          <button
            type="button"
            onClick={() => setShowDocForm((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Doctor Profile
          </button>
        )}
      </div>

      {subTab === 'workspace' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Appointment Queue */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Appointments Queue ({visibleAppointments.length})
              </h2>
              <p className="text-xs text-slate-500">Select a visit to record clinical notes</p>
            </div>
            {visibleAppointments.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No active appointments available for consultation.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
                {visibleAppointments.map((appt) => {
                  const pat = patients.find((p) => p.id === appt.patientId);
                  const doc = doctors.find((d) => d.id === appt.doctorId);
                  const isSelected = activeAppt?.id === appt.id;
                  const isMine =
                    currentUser.role === 'DOCTOR' && currentUser.doctorId === appt.doctorId;
                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => setSelectedApptId(appt.id)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {pat?.fullName ?? `Patient #${appt.patientId}`}
                        </span>
                        <StatusBadge status={appt.status} />
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        <span className="font-mono">{pat?.uhid}</span> · {appt.appointmentDate}{' '}
                        {appt.timeSlot}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {doc?.name} {isMine ? '(Assigned to you)' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Consultation Form */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
            {!activeAppt ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Select an appointment from the queue to start consultation.
              </div>
            ) : (
              <>
                {(() => {
                  const pat = patients.find((p) => p.id === activeAppt.patientId);
                  const doc = doctors.find((d) => d.id === activeAppt.doctorId);
                  return (
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-5 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <Stethoscope className="h-4 w-4 text-teal-700" />
                          <h3 className="text-base font-bold text-slate-900">
                            {pat?.fullName} <span className="font-mono text-xs text-teal-800">({pat?.uhid})</span>
                          </h3>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {pat?.age}y · {pat?.gender} · Consulting {doc?.name} ({activeAppt.department})
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <StatusBadge status={activeAppt.status} />
                        {pat && doc && (
                          <button
                            type="button"
                            onClick={() => onRecommendAdmission(pat.id, doc.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <BedDouble className="h-3.5 w-3.5" />
                            Admit to IPD
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <form onSubmit={handleSaveConsultation} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Presenting Symptoms *
                      </label>
                      <textarea
                        rows={3}
                        required
                        disabled={!canConsult}
                        value={symptoms}
                        onChange={(e) => setSymptoms(e.target.value)}
                        placeholder="Fever, cough, blood pressure readings..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Provisional / Confirmed Diagnosis *
                      </label>
                      <textarea
                        rows={3}
                        required
                        disabled={!canConsult}
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="e.g. Acute viral upper respiratory infection"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Clinical Visit Notes *
                    </label>
                    <textarea
                      rows={3}
                      required
                      disabled={!canConsult}
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      placeholder="Examination findings, vitals, and clinical assessment..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Patient Advice &amp; Follow-Up Plan
                    </label>
                    <input
                      type="text"
                      disabled={!canConsult}
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                      placeholder="Hydration, rest, review after 5 days or if fever persists"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none disabled:bg-slate-50"
                    />
                  </div>

                  {/* Prescription Items */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-semibold text-slate-800">
                        Prescription Items
                      </h4>
                      {canConsult && (
                        <button
                          type="button"
                          onClick={() => setPrescriptions((p) => [...p, { ...EMPTY_RX }])}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Medication
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {prescriptions.map((rx, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-slate-200 rounded-lg p-2.5 bg-slate-50/50"
                        >
                          <input
                            type="text"
                            disabled={!canConsult}
                            value={rx.medicineName}
                            onChange={(e) => updateRx(idx, 'medicineName', e.target.value)}
                            placeholder="Medicine name"
                            className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                          />
                          <input
                            type="text"
                            disabled={!canConsult}
                            value={rx.dosage}
                            onChange={(e) => updateRx(idx, 'dosage', e.target.value)}
                            placeholder="Dosage (500mg)"
                            className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                          />
                          <input
                            type="text"
                            disabled={!canConsult}
                            value={rx.frequency}
                            onChange={(e) => updateRx(idx, 'frequency', e.target.value)}
                            placeholder="1-0-1"
                            className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                          />
                          <input
                            type="text"
                            disabled={!canConsult}
                            value={rx.duration}
                            onChange={(e) => updateRx(idx, 'duration', e.target.value)}
                            placeholder="5 days"
                            className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                          />
                          <div className="sm:col-span-2 flex items-center gap-1">
                            <input
                              type="text"
                              disabled={!canConsult}
                              value={rx.instructions}
                              onChange={(e) => updateRx(idx, 'instructions', e.target.value)}
                              placeholder="After food"
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                            />
                            {canConsult && prescriptions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPrescriptions((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                                aria-label="Remove medication"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {canConsult && (
                    <div className="pt-3 flex justify-end">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                      >
                        <UserCheck className="h-4 w-4" />
                        {saving ? 'Saving...' : 'Save Consultation & Mark Completed'}
                      </button>
                    </div>
                  )}
                </form>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {showDocForm && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-4">Add Doctor Profile</h3>
              <form onSubmit={handleCreateDoctor} className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <input
                  type="text"
                  required
                  value={docForm.name}
                  onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                  placeholder="Dr. Full Name *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={docForm.department}
                  onChange={(e) => setDocForm({ ...docForm, department: e.target.value })}
                  placeholder="Department *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={docForm.speciality}
                  onChange={(e) => setDocForm({ ...docForm, speciality: e.target.value })}
                  placeholder="Speciality *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={docForm.qualification}
                  onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })}
                  placeholder="Qualification *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  required
                  value={docForm.phone}
                  onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })}
                  placeholder="Phone *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  required
                  value={docForm.consultationFee}
                  onChange={(e) => setDocForm({ ...docForm, consultationFee: e.target.value })}
                  placeholder="Consultation Fee *"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={docForm.availabilityDays}
                  onChange={(e) => setDocForm({ ...docForm, availabilityDays: e.target.value })}
                  placeholder="Days (Mon - Sat)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={docForm.availabilityHours}
                    onChange={(e) => setDocForm({ ...docForm, availabilityHours: e.target.value })}
                    placeholder="Hours"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Doctor</th>
                    <th className="py-2.5 px-4">Department &amp; Speciality</th>
                    <th className="py-2.5 px-4">Availability</th>
                    <th className="py-2.5 px-4 text-right">OPD Fee</th>
                    <th className="py-2.5 px-4">Status</th>
                    {isAdmin && <th className="py-2.5 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{doc.name}</div>
                        <div className="text-xs text-slate-500">{doc.qualification}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-900">{doc.department}</div>
                        <div className="text-slate-500">{doc.speciality}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{doc.availabilityDays}</div>
                        <div className="font-mono text-slate-500">{doc.availabilityHours}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatCurrency(doc.consultationFee)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={doc.active ? 'Active' : 'Inactive'} />
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleDoctor(doc)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {doc.active ? 'Mark Unavailable' : 'Activate'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
