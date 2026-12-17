import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BedDouble,
  CalendarClock,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type {
  Admission,
  Appointment,
  Bill,
  BillItem,
  Consultation,
  DashboardSummary,
  Discharge,
  Doctor,
  Patient,
  Payment,
  UserPublic,
  UserRole,
  WardBed,
} from './types/hims.ts';
import { AdminAccessView } from './components/AdminAccessView.tsx';
import { AdmissionsBedsView } from './components/AdmissionsBedsView.tsx';
import { AppointmentsView } from './components/AppointmentsView.tsx';
import { BillingView } from './components/BillingView.tsx';
import { ConsultationsView } from './components/ConsultationsView.tsx';
import { DashboardView, type NavTab } from './components/DashboardView.tsx';
import { DischargeView } from './components/DischargeView.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { PatientsView } from './components/PatientsView.tsx';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB'],
  },
  {
    id: 'patients',
    label: 'Patients',
    icon: Users,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB'],
  },
  {
    id: 'appointments',
    label: 'OPD Appointments',
    icon: CalendarClock,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE'],
  },
  {
    id: 'consultations',
    label: 'Doctors & Consults',
    icon: Stethoscope,
    roles: ['ADMIN', 'DOCTOR', 'RECEPTION', 'NURSE'],
  },
  {
    id: 'admissions',
    label: 'IPD & Beds',
    icon: BedDouble,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE'],
  },
  {
    id: 'billing',
    label: 'Billing & Payments',
    icon: Receipt,
    roles: ['ADMIN', 'BILLING', 'RECEPTION', 'LAB', 'NURSE', 'DOCTOR'],
  },
  {
    id: 'discharge',
    label: 'Discharge',
    icon: ClipboardCheck,
    roles: ['ADMIN', 'DOCTOR', 'RECEPTION', 'BILLING'],
  },
  {
    id: 'admin',
    label: 'Staff & Audit Log',
    icon: ShieldCheck,
    roles: ['ADMIN'],
  },
];

export default function App() {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [summary, setSummary] = useState<DashboardSummary>({
    totalPatients: 0,
    todaysAppointments: 0,
    occupiedBeds: 0,
    availableBeds: 0,
    totalBeds: 0,
    activeAdmissions: 0,
    pendingDues: 0,
  });
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [beds, setBeds] = useState<WardBed[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [bills, setBills] = useState<Array<Bill & { items: BillItem[]; payments: Payment[] }>>([]);
  const [discharges, setDischarges] = useState<Discharge[]>([]);

  // Cross-tab context pointers
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [contextPatientId, setContextPatientId] = useState<number | null>(null);
  const [contextDoctorId, setContextDoctorId] = useState<number | null>(null);
  const [contextAppointmentId, setContextAppointmentId] = useState<number | null>(null);
  const [contextAdmissionId, setContextAdmissionId] = useState<number | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [dash, consultRes, admRes, disRes] = await Promise.all([
        apiFetch<{
          summary: DashboardSummary;
          appointments: Appointment[];
          beds: WardBed[];
          bills: Array<Bill & { items: BillItem[]; payments: Payment[] }>;
          patients: Patient[];
          doctors: Doctor[];
        }>('/api/dashboard'),
        apiFetch<{ consultations: Consultation[] }>('/api/consultations'),
        apiFetch<{ admissions: Admission[] }>('/api/admissions'),
        apiFetch<{ discharges: Discharge[] }>('/api/discharges'),
      ]);
      setSummary(dash.summary);
      setPatients(dash.patients);
      setDoctors(dash.doctors);
      setAppointments(dash.appointments);
      setBeds(dash.beds);
      setBills(dash.bills);
      setConsultations(consultRes.consultations);
      setAdmissions(admRes.admissions);
      setDischarges(disRes.discharges);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to fetch hospital records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadWorkspace();
    }
  }, [user, loadWorkspace]);

  const allowedNavItems = useMemo(
    () => (user ? NAV_ITEMS.filter((item) => item.roles.includes(user.role)) : []),
    [user]
  );

  function handleNavigate(
    tab: NavTab,
    ctx?: { patientId?: number; doctorId?: number; appointmentId?: number; admissionId?: number }
  ) {
    setContextPatientId(ctx?.patientId ?? null);
    setContextDoctorId(ctx?.doctorId ?? null);
    setContextAppointmentId(ctx?.appointmentId ?? null);
    setContextAdmissionId(ctx?.admissionId ?? null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on sign out
    } finally {
      setAuthToken(null);
      setUser(null);
      setActiveTab('dashboard');
      setSelectedProfileId(null);
    }
  }

  if (!user) {
    return <LoginScreen onAuthenticated={(u) => setUser(u)} />;
  }

  const activeNavMeta = NAV_ITEMS.find((i) => i.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Stethoscope className="h-4 w-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
            CareFlow HIMS
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-slate-900 truncate">{user.name}</div>
            <div className="text-slate-500 font-mono mt-0.5">{user.role}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-base text-slate-900">CareFlow HIMS</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {allowedNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">CareFlow HIMS</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{activeNavMeta.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">
              {user.name} · <span className="font-mono font-semibold text-teal-800">{user.role}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {loadError && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {loadError}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              role={user.role}
              summary={summary}
              patients={patients}
              doctors={doctors}
              appointments={appointments}
              admissions={admissions}
              beds={beds}
              bills={bills}
              onNavigate={handleNavigate}
              onOpenProfile={(patId) => {
                setSelectedProfileId(patId);
                handleNavigate('patients');
              }}
            />
          )}

          {activeTab === 'patients' && (
            <PatientsView
              role={user.role}
              patients={patients}
              onRefresh={loadWorkspace}
              onBookAppointment={(patId) => handleNavigate('appointments', { patientId: patId })}
              onAdmitPatient={(patId) => handleNavigate('admissions', { patientId: patId })}
              selectedProfileId={selectedProfileId}
              onSelectProfileId={setSelectedProfileId}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsView
              role={user.role}
              patients={patients}
              doctors={doctors}
              appointments={appointments}
              initialPatientId={contextPatientId}
              onRefresh={loadWorkspace}
              onOpenConsultation={(apptId) =>
                handleNavigate('consultations', { appointmentId: apptId })
              }
            />
          )}

          {activeTab === 'consultations' && (
            <ConsultationsView
              currentUser={user}
              patients={patients}
              doctors={doctors}
              appointments={appointments}
              consultations={consultations}
              initialAppointmentId={contextAppointmentId}
              onRefresh={loadWorkspace}
              onRecommendAdmission={(patId, docId) =>
                handleNavigate('admissions', { patientId: patId, doctorId: docId })
              }
            />
          )}

          {activeTab === 'admissions' && (
            <AdmissionsBedsView
              role={user.role}
              patients={patients}
              doctors={doctors}
              beds={beds}
              admissions={admissions}
              initialPatientId={contextPatientId}
              initialDoctorId={contextDoctorId}
              onRefresh={loadWorkspace}
              onOpenBilling={(patId, admId) =>
                handleNavigate('billing', { patientId: patId, admissionId: admId })
              }
              onOpenDischarge={(admId) => handleNavigate('discharge', { admissionId: admId })}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              role={user.role}
              patients={patients}
              admissions={admissions}
              beds={beds}
              bills={bills}
              initialPatientId={contextPatientId}
              initialAdmissionId={contextAdmissionId}
              onRefresh={loadWorkspace}
            />
          )}

          {activeTab === 'discharge' && (
            <DischargeView
              role={user.role}
              patients={patients}
              doctors={doctors}
              beds={beds}
              admissions={admissions}
              bills={bills}
              discharges={discharges}
              initialAdmissionId={contextAdmissionId}
              onRefresh={loadWorkspace}
              onOpenBilling={(patId, admId) =>
                handleNavigate('billing', { patientId: patId, admissionId: admId })
              }
            />
          )}

          {activeTab === 'admin' && user.role === 'ADMIN' && (
            <AdminAccessView doctors={doctors} />
          )}
        </main>
      </div>
    </div>
  );
}
