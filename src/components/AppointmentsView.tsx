import React, { useMemo, useState } from 'react';
import { CalendarPlus, Search, Stethoscope } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api.ts';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  Patient,
  UserRole,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface AppointmentsViewProps {
  role: UserRole;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  initialPatientId?: number | null;
  onRefresh: () => Promise<void>;
  onOpenConsultation: (appointmentId: number) => void;
}

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
];

export function AppointmentsView({
  role,
  patients,
  doctors,
  appointments,
  initialPatientId,
  onRefresh,
  onOpenConsultation,
}: AppointmentsViewProps) {
  const canBook = role === 'ADMIN' || role === 'RECEPTION';
  const canChangeStatus =
    role === 'ADMIN' || role === 'RECEPTION' || role === 'DOCTOR' || role === 'NURSE';
  const canConsult = role === 'ADMIN' || role === 'DOCTOR';

  const today = new Date().toISOString().slice(0, 10);

  const [patientId, setPatientId] = useState<string>(
    initialPatientId ? String(initialPatientId) : String(patients[0]?.id ?? '')
  );
  const [doctorId, setDoctorId] = useState<string>(String(doctors[0]?.id ?? ''));
  const [appointmentDate, setAppointmentDate] = useState<string>(today);
  const [timeSlot, setTimeSlot] = useState<string>('10:00');
  const [reason, setReason] = useState<string>('');
  const [booking, setBooking] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (initialPatientId) {
      setPatientId(String(initialPatientId));
    }
  }, [initialPatientId]);

  const occupiedSlotsForSelection = useMemo(() => {
    const dId = Number(doctorId);
    return new Set(
      appointments
        .filter(
          (a) =>
            a.doctorId === dId &&
            a.appointmentDate === appointmentDate &&
            a.status !== 'Cancelled'
        )
        .map((a) => a.timeSlot)
    );
  }, [appointments, doctorId, appointmentDate]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (!q) return true;
      const pat = patients.find((p) => p.id === a.patientId);
      const doc = doctors.find((d) => d.id === a.doctorId);
      return (
        a.reason.toLowerCase().includes(q) ||
        a.department.toLowerCase().includes(q) ||
        (pat &&
          (pat.fullName.toLowerCase().includes(q) || pat.uhid.toLowerCase().includes(q))) ||
        (doc && doc.name.toLowerCase().includes(q))
      );
    });
  }, [appointments, patients, doctors, statusFilter, search]);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setBooking(true);
    setFeedback(null);
    try {
      const selectedDoc = doctors.find((d) => d.id === Number(doctorId));
      await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patientId: Number(patientId),
          doctorId: Number(doctorId),
          department: selectedDoc?.department,
          appointmentDate,
          timeSlot,
          reason,
        }),
      });
      setReason('');
      setFeedback({
        type: 'success',
        text: `Appointment booked for ${appointmentDate} at ${timeSlot}.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to book appointment.',
      });
    } finally {
      setBooking(false);
    }
  }

  async function handleStatusChange(id: number, status: AppointmentStatus) {
    setFeedback(null);
    try {
      await apiFetch(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: 'success', text: `Appointment #${id} updated to ${status}.` });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update status.',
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

      {/* Book Appointment Form */}
      {canBook && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <CalendarPlus className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">Book OPD Appointment</h2>
          </div>

          <form onSubmit={handleBook} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Patient *</label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.uhid} — {p.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Doctor &amp; Speciality *
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                <option value="">Select doctor...</option>
                {doctors
                  .filter((d) => d.active)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.department} · {formatCurrency(d.consultationFee)})
                    </option>
                  ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Time Slot *</label>
              <select
                required
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-teal-700 focus:outline-none"
              >
                {TIME_SLOTS.map((slot) => {
                  const isTaken = occupiedSlotsForSelection.has(slot);
                  return (
                    <option key={slot} value={slot}>
                      {slot} {isTaken ? '(Booked)' : ''}
                    </option>
                  );
                })}
              </select>
              {occupiedSlotsForSelection.has(timeSlot) && (
                <p className="text-[11px] text-red-700 mt-1">
                  Slot already occupied for this doctor.
                </p>
              )}
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={booking || !patientId || !doctorId}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {booking ? 'Booking...' : 'Book Slot'}
              </button>
            </div>

            <div className="md:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chief Complaint / Visit Reason *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Routine cardiac checkup, chest tightness since morning"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
          </form>
        </div>
      )}

      {/* Appointments Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            OPD Appointment Queue ({filteredAppointments.length})
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient, UHID, doctor..."
                className="w-56 rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {['All', 'Booked', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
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
        </div>

        {filteredAppointments.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">
            No appointments match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Date &amp; Slot</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Doctor &amp; Dept</th>
                  <th className="py-2.5 px-4">Reason</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredAppointments.map((appt) => {
                  const pat = patients.find((p) => p.id === appt.patientId);
                  const doc = doctors.find((d) => d.id === appt.doctorId);
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        <div className="font-semibold">{appt.appointmentDate}</div>
                        <div className="text-slate-500">{appt.timeSlot}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {pat?.fullName ?? `Patient #${appt.patientId}`}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{pat?.uhid}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-900">
                          {doc?.name ?? `Doctor #${appt.doctorId}`}
                        </div>
                        <div className="text-slate-500">{appt.department}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {appt.reason}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {canChangeStatus && appt.status === 'Booked' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(appt.id, 'Confirmed')}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Confirm
                            </button>
                          )}
                          {canChangeStatus &&
                            (appt.status === 'Booked' || appt.status === 'Confirmed') && (
                              <button
                                type="button"
                                onClick={() => handleStatusChange(appt.id, 'Checked-in')}
                                className="rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100 cursor-pointer"
                              >
                                Check In
                              </button>
                            )}
                          {canConsult && appt.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => onOpenConsultation(appt.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                            >
                              <Stethoscope className="h-3.5 w-3.5" />
                              {appt.status === 'Completed' ? 'View Visit' : 'Consult'}
                            </button>
                          )}
                          {canBook &&
                            appt.status !== 'Completed' &&
                            appt.status !== 'Cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleStatusChange(appt.id, 'Cancelled')}
                                className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                Cancel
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
    </div>
  );
}
