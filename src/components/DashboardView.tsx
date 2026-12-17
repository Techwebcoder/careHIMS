import React, { useMemo, useState } from 'react';
import {
  Activity,
  BedDouble,
  CalendarClock,
  Download,
  IndianRupee,
  Search,
  Users,
} from 'lucide-react';
import { downloadCsv, formatCurrency, formatDateTime } from '../lib/api.ts';
import type {
  Admission,
  Appointment,
  Bill,
  BillItem,
  DashboardSummary,
  Doctor,
  Patient,
  Payment,
  UserRole,
  WardBed,
} from '../types/hims.ts';
import { StatusBadge } from './StatusBadge.tsx';

export type NavTab =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'consultations'
  | 'admissions'
  | 'billing'
  | 'discharge'
  | 'admin';

interface DashboardViewProps {
  role: UserRole;
  summary: DashboardSummary;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  admissions: Admission[];
  beds: WardBed[];
  bills: Array<Bill & { items: BillItem[]; payments: Payment[] }>;
  onNavigate: (tab: NavTab, context?: { patientId?: number; appointmentId?: number; admissionId?: number }) => void;
  onOpenProfile: (patientId: number) => void;
}

export function DashboardView({
  role,
  summary,
  patients,
  doctors,
  appointments,
  admissions,
  beds,
  bills,
  onNavigate,
  onOpenProfile,
}: DashboardViewProps) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | 'Inpatient' | 'OPD Active' | 'Pending Dues'>('All');

  const ledgerRows = useMemo(() => {
    return patients.map((p) => {
      const pAppts = appointments.filter((a) => a.patientId === p.id);
      const latestAppt = pAppts[0] ?? null;
      const activeAdm = admissions.find((a) => a.patientId === p.id && a.status === 'Admitted') ?? null;
      const bed = activeAdm ? beds.find((b) => b.id === activeAdm.bedId) ?? null : null;
      const doc = activeAdm
        ? doctors.find((d) => d.id === activeAdm.doctorId)
        : latestAppt
        ? doctors.find((d) => d.id === latestAppt.doctorId)
        : null;
      const pBills = bills.filter((b) => b.patientId === p.id);
      const totalDues = pBills.reduce((s, b) => s + b.balance, 0);
      const stage = activeAdm
        ? 'Inpatient'
        : latestAppt
        ? latestAppt.status
        : 'Registered';

      return {
        patient: p,
        latestAppt,
        activeAdm,
        bed,
        doctor: doc ?? null,
        totalDues,
        stage,
      };
    });
  }, [patients, appointments, admissions, beds, doctors, bills]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledgerRows.filter((row) => {
      if (stageFilter === 'Inpatient' && !row.activeAdm) return false;
      if (
        stageFilter === 'OPD Active' &&
        (!row.latestAppt || !['Booked', 'Confirmed', 'Checked-in'].includes(row.latestAppt.status))
      ) {
        return false;
      }
      if (stageFilter === 'Pending Dues' && row.totalDues <= 0) return false;
      if (!q) return true;
      return (
        row.patient.uhid.toLowerCase().includes(q) ||
        row.patient.fullName.toLowerCase().includes(q) ||
        row.patient.phone.toLowerCase().includes(q) ||
        (row.bed?.bedNumber.toLowerCase().includes(q) ?? false) ||
        (row.doctor?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ledgerRows, search, stageFilter]);

  function handleExportCsv() {
    downloadCsv(
      `careflow-patient-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['UHID', 'Patient Name', 'Phone', 'Current Stage', 'Attending Doctor', 'Bed', 'Pending Dues (INR)'],
      filteredRows.map((r) => [
        r.patient.uhid,
        r.patient.fullName,
        r.patient.phone,
        r.stage,
        r.doctor?.name ?? '—',
        r.bed?.bedNumber ?? '—',
        r.totalDues.toFixed(2),
      ])
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Patients</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalPatients}
          </p>
          <p className="mt-1 text-xs text-slate-500">Registered UHID records</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s OPD</span>
            <CalendarClock className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.todaysAppointments}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active scheduled visits</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bed Occupancy</span>
            <BedDouble className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.occupiedBeds} <span className="text-sm font-normal text-slate-500">/ {summary.totalBeds}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-700 font-medium tabular-nums">
            {summary.availableBeds} beds available
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Admissions</span>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.activeAdmissions}
          </p>
          <p className="mt-1 text-xs text-slate-500">Current IPD inpatients</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Dues</span>
            <IndianRupee className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums font-mono">
            {formatCurrency(summary.pendingDues)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across open invoices</p>
        </div>
      </div>

      {/* Patient Journey & Operations Report */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Patient Journey &amp; Operations Report
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Search patients across OPD, IPD admissions, bed allocations, and billing dues.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search UHID, name, bed, doctor..."
                className="w-60 rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Inpatient', 'OPD Active', 'Pending Dues'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStageFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    stageFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-slate-700">No patient records match your filter.</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your search criteria or register a new patient to start a clinical journey.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">UHID</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Doctor / Dept</th>
                  <th className="py-2.5 px-4">Bed</th>
                  <th className="py-2.5 px-4 text-right">Pending Dues</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRows.map(({ patient, latestAppt, activeAdm, bed, doctor, totalDues, stage }) => (
                  <tr key={patient.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                      {patient.uhid}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(patient.id)}
                        className="font-semibold text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                      >
                        {patient.fullName}
                      </button>
                      <div className="text-xs text-slate-500">
                        {patient.age}y · {patient.gender} · {patient.phone}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={stage === 'Inpatient' ? 'Admitted' : stage} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {doctor ? (
                        <div>
                          <div className="font-medium text-slate-900">{doctor.name}</div>
                          <div className="text-slate-500">{doctor.department}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {bed ? `${bed.bedNumber} (${bed.bedType})` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                      <span className={totalDues > 0 ? 'text-red-700' : 'text-emerald-700'}>
                        {formatCurrency(totalDues)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(patient.id)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                        >
                          Profile
                        </button>
                        {(role === 'ADMIN' || role === 'RECEPTION') && !activeAdm && (
                          <button
                            type="button"
                            onClick={() => onNavigate('appointments', { patientId: patient.id })}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Book OPD
                          </button>
                        )}
                        {(role === 'ADMIN' || role === 'DOCTOR') &&
                          latestAppt &&
                          latestAppt.status !== 'Completed' &&
                          latestAppt.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('consultations', { appointmentId: latestAppt.id })
                              }
                              className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                            >
                              Consult
                            </button>
                          )}
                        {activeAdm && (role === 'ADMIN' || role === 'DOCTOR' || role === 'RECEPTION') && (
                          <button
                            type="button"
                            onClick={() => onNavigate('discharge', { admissionId: activeAdm.id })}
                            className="text-xs font-medium text-amber-700 hover:text-amber-900 cursor-pointer"
                          >
                            Discharge
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ward Quick Summary & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Ward &amp; Bed Snapshot</h3>
            <button
              type="button"
              onClick={() => onNavigate('admissions')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
            >
              Manage Beds
            </button>
          </div>
          <div className="divide-y divide-slate-200">
            {beds.slice(0, 6).map((bed) => (
              <div key={bed.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-mono text-xs font-semibold text-slate-900">{bed.bedNumber}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {bed.wardName} · {bed.bedType}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {formatCurrency(bed.dailyRate)}/day
                  </span>
                  <StatusBadge status={bed.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent OPD Appointments</h3>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
            >
              View All
            </button>
          </div>
          {appointments.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No appointments booked yet.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {appointments.slice(0, 6).map((appt) => {
                const pat = patients.find((p) => p.id === appt.patientId);
                const doc = doctors.find((d) => d.id === appt.doctorId);
                return (
                  <div key={appt.id} className="px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">
                        {pat?.fullName ?? `Patient #${appt.patientId}`}
                        <span className="font-mono text-xs text-slate-500 ml-2">{pat?.uhid}</span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {doc?.name} · {appt.appointmentDate} at {appt.timeSlot}
                      </div>
                    </div>
                    <StatusBadge status={appt.status} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Subtle note for timestamps */}
      <p className="text-xs text-slate-400 text-right">
        Last refreshed {formatDateTime(new Date().toISOString())}
      </p>
    </div>
  );
}
