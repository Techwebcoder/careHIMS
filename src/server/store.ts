import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import { hashPassword } from './auth.ts';
import type {
  Admission,
  Appointment,
  AppointmentStatus,
  AuditLog,
  BedStatus,
  BedType,
  Bill,
  BillItem,
  BillItemCategory,
  Consultation,
  DashboardSummary,
  Discharge,
  Doctor,
  Gender,
  Patient,
  PatientProfileData,
  Payment,
  PaymentMode,
  PrescriptionItem,
  UserPublic,
  UserRole,
  WardBed,
} from '../types/hims.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface StoredUser extends UserPublic {
  passwordHash: string;
}

interface StoreState {
  counters: {
    users: number;
    doctors: number;
    patients: number;
    appointments: number;
    consultations: number;
    beds: number;
    admissions: number;
    bills: number;
    billItems: number;
    payments: number;
    discharges: number;
    auditLogs: number;
  };
  users: StoredUser[];
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  consultations: Consultation[];
  beds: WardBed[];
  admissions: Admission[];
  bills: Bill[];
  billItems: BillItem[];
  payments: Payment[];
  discharges: Discharge[];
  auditLogs: AuditLog[];
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function computeAgeFromDob(dob: string): number {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDemoPassword(): string {
  const envPass = process.env.HIMS_DEMO_PASSWORD?.trim();
  return envPass && envPass.length >= 6 ? envPass : 'CareFlow@2026';
}

function buildInitialSeedState(): StoreState {
  const now = new Date().toISOString();
  const today = todayIsoDate();
  const demoHash = hashPassword(getDemoPassword());

  const doctors: Doctor[] = [
    {
      id: 1,
      name: 'Dr. Ananya Rao',
      department: 'General Medicine',
      speciality: 'Internal Medicine',
      qualification: 'MBBS, MD (General Medicine)',
      phone: '+91-98100-11221',
      consultationFee: 600,
      availabilityDays: 'Mon - Sat',
      availabilityHours: '09:00 AM - 04:00 PM',
      active: true,
      createdAt: now,
    },
    {
      id: 2,
      name: 'Dr. Vikram Mehta',
      department: 'Cardiology',
      speciality: 'Interventional Cardiology',
      qualification: 'MBBS, MD, DM (Cardiology)',
      phone: '+91-98100-11222',
      consultationFee: 1200,
      availabilityDays: 'Mon - Fri',
      availabilityHours: '10:00 AM - 05:00 PM',
      active: true,
      createdAt: now,
    },
    {
      id: 3,
      name: 'Dr. Priya Nair',
      department: 'Orthopedics',
      speciality: 'Joint & Trauma Care',
      qualification: 'MBBS, MS (Ortho)',
      phone: '+91-98100-11223',
      consultationFee: 900,
      availabilityDays: 'Tue - Sun',
      availabilityHours: '09:30 AM - 03:30 PM',
      active: true,
      createdAt: now,
    },
    {
      id: 4,
      name: 'Dr. Rohan Kulkarni',
      department: 'Pediatrics',
      speciality: 'Neonatology & Pediatrics',
      qualification: 'MBBS, DCH, MD (Pediatrics)',
      phone: '+91-98100-11224',
      consultationFee: 700,
      availabilityDays: 'Mon - Sat',
      availabilityHours: '08:30 AM - 02:30 PM',
      active: true,
      createdAt: now,
    },
  ];

  const users: StoredUser[] = [
    {
      id: 1,
      name: 'Rajeshwari Menon',
      email: 'admin@careflow.demo',
      passwordHash: demoHash,
      role: 'ADMIN',
      doctorId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 2,
      name: 'Kavya Deshmukh',
      email: 'reception@careflow.demo',
      passwordHash: demoHash,
      role: 'RECEPTION',
      doctorId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 3,
      name: 'Dr. Ananya Rao',
      email: 'doctor@careflow.demo',
      passwordHash: demoHash,
      role: 'DOCTOR',
      doctorId: 1,
      active: true,
      createdAt: now,
    },
    {
      id: 4,
      name: 'Nurse Deepa Krishnan',
      email: 'nurse@careflow.demo',
      passwordHash: demoHash,
      role: 'NURSE',
      doctorId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 5,
      name: 'Arjun Sengupta',
      email: 'billing@careflow.demo',
      passwordHash: demoHash,
      role: 'BILLING',
      doctorId: null,
      active: true,
      createdAt: now,
    },
    {
      id: 6,
      name: 'Nikhil Joshi',
      email: 'lab@careflow.demo',
      passwordHash: demoHash,
      role: 'LAB',
      doctorId: null,
      active: true,
      createdAt: now,
    },
  ];

  const patients: Patient[] = [
    {
      id: 1,
      uhid: 'UHID-2026-0001',
      fullName: 'Aarav Sharma',
      dob: '1988-05-14',
      age: computeAgeFromDob('1988-05-14'),
      gender: 'Male',
      phone: '+91-98450-10001',
      address: '42 Indiranagar 2nd Stage, Bengaluru',
      emergencyContactName: 'Neha Sharma',
      emergencyContactPhone: '+91-98450-10002',
      bloodGroup: 'B+',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      uhid: 'UHID-2026-0002',
      fullName: 'Meera Iyer',
      dob: '1965-11-02',
      age: computeAgeFromDob('1965-11-02'),
      gender: 'Female',
      phone: '+91-98450-20001',
      address: '18 Koramangala 4th Block, Bengaluru',
      emergencyContactName: 'Karthik Iyer',
      emergencyContactPhone: '+91-98450-20002',
      bloodGroup: 'O+',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 3,
      uhid: 'UHID-2026-0003',
      fullName: 'Siddharth Verma',
      dob: '1994-02-23',
      age: computeAgeFromDob('1994-02-23'),
      gender: 'Male',
      phone: '+91-98450-30001',
      address: '905 Whitefield Main Rd, Bengaluru',
      emergencyContactName: 'Pooja Verma',
      emergencyContactPhone: '+91-98450-30002',
      bloodGroup: 'A+',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const beds: WardBed[] = [
    { id: 1, wardName: 'General Ward A', roomNumber: 'GW-101', bedNumber: 'GW-101-A', bedType: 'General', dailyRate: 1500, status: 'Available', updatedAt: now },
    { id: 2, wardName: 'General Ward A', roomNumber: 'GW-101', bedNumber: 'GW-101-B', bedType: 'General', dailyRate: 1500, status: 'Occupied', updatedAt: now },
    { id: 3, wardName: 'General Ward A', roomNumber: 'GW-102', bedNumber: 'GW-102-A', bedType: 'General', dailyRate: 1500, status: 'Cleaning', updatedAt: now },
    { id: 4, wardName: 'Semi-Private Wing', roomNumber: 'SP-201', bedNumber: 'SP-201-A', bedType: 'Semi-Private', dailyRate: 3200, status: 'Available', updatedAt: now },
    { id: 5, wardName: 'Semi-Private Wing', roomNumber: 'SP-202', bedNumber: 'SP-202-A', bedType: 'Semi-Private', dailyRate: 3200, status: 'Available', updatedAt: now },
    { id: 6, wardName: 'Private Suite', roomNumber: 'PV-301', bedNumber: 'PV-301-A', bedType: 'Private', dailyRate: 5500, status: 'Available', updatedAt: now },
    { id: 7, wardName: 'Private Suite', roomNumber: 'PV-302', bedNumber: 'PV-302-A', bedType: 'Private', dailyRate: 5500, status: 'Maintenance', updatedAt: now },
    { id: 8, wardName: 'Intensive Care Unit', roomNumber: 'ICU-01', bedNumber: 'ICU-01-A', bedType: 'ICU', dailyRate: 9500, status: 'Available', updatedAt: now },
    { id: 9, wardName: 'Intensive Care Unit', roomNumber: 'ICU-02', bedNumber: 'ICU-02-A', bedType: 'ICU', dailyRate: 9500, status: 'Available', updatedAt: now },
  ];

  const appointments: Appointment[] = [
    {
      id: 1,
      patientId: 1,
      doctorId: 1,
      department: 'General Medicine',
      appointmentDate: today,
      timeSlot: '09:30',
      status: 'Checked-in',
      reason: 'Persistent fever and fatigue for 3 days',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      patientId: 3,
      doctorId: 3,
      department: 'Orthopedics',
      appointmentDate: today,
      timeSlot: '11:00',
      status: 'Confirmed',
      reason: 'Right ankle sprain follow-up',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const admissions: Admission[] = [
    {
      id: 1,
      admissionCode: 'ADM-2026-0001',
      patientId: 2,
      doctorId: 2,
      bedId: 2,
      department: 'Cardiology',
      admissionAt: now,
      reason: 'Hypertensive episode requiring 48h telemetry observation',
      status: 'Admitted',
      dischargedAt: null,
      createdAt: now,
    },
  ];

  const bills: Bill[] = [
    {
      id: 1,
      billNumber: 'INV-2026-0001',
      patientId: 2,
      admissionId: 1,
      appointmentId: null,
      subtotal: 4200,
      discountPercent: 0,
      discountAmount: 0,
      taxPercent: 5,
      taxAmount: 210,
      grandTotal: 4410,
      paidAmount: 2000,
      balance: 2410,
      paymentStatus: 'Partially Paid',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const billItems: BillItem[] = [
    {
      id: 1,
      billId: 1,
      category: 'Room/Bed',
      description: 'General Ward A (GW-101-B) — 2 days',
      quantity: 2,
      unitPrice: 1500,
      lineTotal: 3000,
      createdAt: now,
    },
    {
      id: 2,
      billId: 1,
      category: 'Consultation',
      description: 'Cardiology Specialist Consultation — Dr. Vikram Mehta',
      quantity: 1,
      unitPrice: 1200,
      lineTotal: 1200,
      createdAt: now,
    },
  ];

  const payments: Payment[] = [
    {
      id: 1,
      billId: 1,
      amount: 2000,
      mode: 'UPI',
      reference: 'UPI-20261217-8841',
      paidAt: now,
      recordedByUserId: 5,
    },
  ];

  return {
    counters: {
      users: 6,
      doctors: 4,
      patients: 3,
      appointments: 2,
      consultations: 0,
      beds: 9,
      admissions: 1,
      bills: 1,
      billItems: 2,
      payments: 1,
      discharges: 0,
      auditLogs: 0,
    },
    users,
    doctors,
    patients,
    appointments,
    consultations: [],
    beds,
    admissions,
    bills,
    billItems,
    payments,
    discharges: [],
    auditLogs: [],
  };
}

function recalculateBill(bill: Bill, items: BillItem[], payments: Payment[]): Bill {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const discountAmount = roundMoney((subtotal * bill.discountPercent) / 100);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = roundMoney((taxable * bill.taxPercent) / 100);
  const grandTotal = roundMoney(taxable + taxAmount);
  const paidAmount = roundMoney(payments.reduce((sum, p) => sum + p.amount, 0));
  const balance = roundMoney(Math.max(0, grandTotal - paidAmount));
  let paymentStatus: Bill['paymentStatus'] = 'Unpaid';
  if (grandTotal > 0 && balance === 0) {
    paymentStatus = 'Paid';
  } else if (paidAmount > 0 && balance > 0) {
    paymentStatus = 'Partially Paid';
  } else if (grandTotal === 0 && paidAmount === 0) {
    paymentStatus = 'Unpaid';
  }
  return {
    ...bill,
    subtotal,
    discountAmount,
    taxAmount,
    grandTotal,
    paidAmount,
    balance,
    paymentStatus,
    updatedAt: new Date().toISOString(),
  };
}

export interface CreatePatientInput {
  fullName: string;
  dob: string;
  gender: Gender;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup?: string;
}

export interface CreateDoctorInput {
  name: string;
  department: string;
  speciality: string;
  qualification: string;
  phone: string;
  consultationFee: number;
  availabilityDays: string;
  availabilityHours: string;
  active?: boolean;
}

export interface CreateAppointmentInput {
  patientId: number;
  doctorId: number;
  department?: string;
  appointmentDate: string;
  timeSlot: string;
  reason: string;
}

export interface SaveConsultationInput {
  appointmentId: number;
  symptoms: string;
  diagnosis: string;
  visitNotes: string;
  advice: string;
  prescriptions: PrescriptionItem[];
  completeAppointment?: boolean;
}

export interface CreateBedInput {
  wardName: string;
  roomNumber: string;
  bedNumber: string;
  bedType: BedType;
  dailyRate: number;
}

export interface CreateAdmissionInput {
  patientId: number;
  doctorId: number;
  bedId: number;
  department?: string;
  admissionAt?: string;
  reason: string;
}

export interface CreateBillInput {
  patientId: number;
  admissionId?: number | null;
  appointmentId?: number | null;
  discountPercent?: number;
  taxPercent?: number;
  items?: Array<{
    category: BillItemCategory;
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export interface AddBillItemInput {
  category: BillItemCategory;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface RecordPaymentInput {
  amount: number;
  mode: PaymentMode;
  reference: string;
}

export interface FinalizeDischargeInput {
  admissionId: number;
  dischargeAt?: string;
  finalDiagnosis: string;
  summary: string;
  advice: string;
  followUpDate: string;
  adminOverride?: boolean;
  overrideReason?: string;
}

export interface HimsStore {
  mode: 'mysql' | 'local';
  init(): Promise<void>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: number): Promise<UserPublic | null>;
  listUsers(): Promise<UserPublic[]>;
  createUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    doctorId?: number | null;
  }): Promise<UserPublic>;
  toggleUserActive(id: number, active: boolean): Promise<UserPublic>;

  getDashboardSummary(): Promise<DashboardSummary>;

  listPatients(search?: string): Promise<Patient[]>;
  createPatient(input: CreatePatientInput): Promise<Patient>;
  updatePatient(id: number, input: Partial<CreatePatientInput>): Promise<Patient>;
  getPatientProfile(id: number): Promise<PatientProfileData>;

  listDoctors(): Promise<Doctor[]>;
  createDoctor(input: CreateDoctorInput): Promise<Doctor>;
  updateDoctor(id: number, input: Partial<CreateDoctorInput>): Promise<Doctor>;

  listAppointments(filters?: {
    date?: string;
    status?: string;
    doctorId?: number;
    search?: string;
  }): Promise<Appointment[]>;
  createAppointment(input: CreateAppointmentInput): Promise<Appointment>;
  updateAppointmentStatus(id: number, status: AppointmentStatus): Promise<Appointment>;

  listConsultations(filters?: { appointmentId?: number; patientId?: number }): Promise<Consultation[]>;
  saveConsultation(input: SaveConsultationInput, actor: UserPublic): Promise<Consultation>;

  listBeds(filters?: { status?: string; wardName?: string }): Promise<WardBed[]>;
  createBed(input: CreateBedInput): Promise<WardBed>;
  updateBedStatus(id: number, status: BedStatus): Promise<WardBed>;

  listAdmissions(status?: string): Promise<Admission[]>;
  createAdmission(input: CreateAdmissionInput, actor: UserPublic): Promise<Admission>;
  transferAdmissionBed(admissionId: number, newBedId: number, actor: UserPublic): Promise<Admission>;

  listBills(filters?: { status?: string; patientId?: number; search?: string }): Promise<
    Array<Bill & { items: BillItem[]; payments: Payment[] }>
  >;
  createBill(input: CreateBillInput): Promise<Bill & { items: BillItem[]; payments: Payment[] }>;
  addBillItem(billId: number, input: AddBillItemInput): Promise<Bill & { items: BillItem[]; payments: Payment[] }>;
  removeBillItem(billId: number, itemId: number): Promise<Bill & { items: BillItem[]; payments: Payment[] }>;
  updateBillRates(
    billId: number,
    discountPercent: number,
    taxPercent: number
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }>;
  recordPayment(
    billId: number,
    input: RecordPaymentInput,
    actor: UserPublic
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }>;

  listDischarges(): Promise<Discharge[]>;
  finalizeDischarge(input: FinalizeDischargeInput, actor: UserPublic): Promise<Discharge>;

  listAuditLogs(): Promise<AuditLog[]>;
}

class LocalJsonStore implements HimsStore {
  mode: 'local' = 'local';
  private filePath: string;
  private state: StoreState;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.state = buildInitialSeedState();
  }

  async init(): Promise<void> {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
          this.state = parsed;
          return;
        }
      } catch {
        // Fall through to seed fresh state
      }
    }
    this.persist();
  }

  private persist(): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  private toPublicUser(u: StoredUser): UserPublic {
    const { passwordHash: _omit, ...pub } = u;
    return pub;
  }

  private logAudit(
    actor: UserPublic,
    action: string,
    entityType: string,
    entityId: number,
    details: string
  ): void {
    this.state.counters.auditLogs += 1;
    this.state.auditLogs.unshift({
      id: this.state.counters.auditLogs,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    });
  }

  private hydrateBill(bill: Bill): Bill & { items: BillItem[]; payments: Payment[] } {
    return {
      ...bill,
      items: this.state.billItems.filter((i) => i.billId === bill.id),
      payments: this.state.payments.filter((p) => p.billId === bill.id),
    };
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: number): Promise<UserPublic | null> {
    const found = this.state.users.find((u) => u.id === id);
    return found ? this.toPublicUser(found) : null;
  }

  async listUsers(): Promise<UserPublic[]> {
    return this.state.users.map((u) => this.toPublicUser(u));
  }

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    doctorId?: number | null;
  }): Promise<UserPublic> {
    const normalized = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new HttpError(409, 'A user with this email already exists.');
    }
    this.state.counters.users += 1;
    const newUser: StoredUser = {
      id: this.state.counters.users,
      name: input.name.trim(),
      email: normalized,
      passwordHash: hashPassword(input.password),
      role: input.role,
      doctorId: input.doctorId ?? null,
      active: true,
      createdAt: new Date().toISOString(),
    };
    this.state.users.push(newUser);
    this.persist();
    return this.toPublicUser(newUser);
  }

  async toggleUserActive(id: number, active: boolean): Promise<UserPublic> {
    const user = this.state.users.find((u) => u.id === id);
    if (!user) throw new HttpError(404, 'User not found.');
    user.active = active;
    this.persist();
    return this.toPublicUser(user);
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const today = todayIsoDate();
    const occupiedBeds = this.state.beds.filter((b) => b.status === 'Occupied').length;
    const availableBeds = this.state.beds.filter((b) => b.status === 'Available').length;
    const activeAdmissions = this.state.admissions.filter((a) => a.status === 'Admitted').length;
    const todaysAppointments = this.state.appointments.filter(
      (a) => a.appointmentDate === today && a.status !== 'Cancelled'
    ).length;
    const pendingDues = roundMoney(
      this.state.bills.reduce((sum, b) => sum + (b.balance > 0 ? b.balance : 0), 0)
    );
    return {
      totalPatients: this.state.patients.length,
      todaysAppointments,
      occupiedBeds,
      availableBeds,
      totalBeds: this.state.beds.length,
      activeAdmissions,
      pendingDues,
    };
  }

  async listPatients(search?: string): Promise<Patient[]> {
    const q = search?.trim().toLowerCase() ?? '';
    const list = [...this.state.patients].sort((a, b) => b.id - a.id);
    if (!q) return list;
    return list.filter(
      (p) =>
        p.uhid.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }

  async createPatient(input: CreatePatientInput): Promise<Patient> {
    this.state.counters.patients += 1;
    const id = this.state.counters.patients;
    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const uhid = `UHID-${year}-${String(id).padStart(4, '0')}`;
    const patient: Patient = {
      id,
      uhid,
      fullName: input.fullName.trim(),
      dob: input.dob,
      age: computeAgeFromDob(input.dob),
      gender: input.gender,
      phone: input.phone.trim(),
      address: input.address.trim(),
      emergencyContactName: input.emergencyContactName.trim(),
      emergencyContactPhone: input.emergencyContactPhone.trim(),
      bloodGroup: input.bloodGroup?.trim() || 'Unknown',
      createdAt: now,
      updatedAt: now,
    };
    this.state.patients.push(patient);
    this.persist();
    return patient;
  }

  async updatePatient(id: number, input: Partial<CreatePatientInput>): Promise<Patient> {
    const patient = this.state.patients.find((p) => p.id === id);
    if (!patient) throw new HttpError(404, 'Patient not found.');
    if (input.fullName !== undefined) patient.fullName = input.fullName.trim();
    if (input.dob !== undefined) {
      patient.dob = input.dob;
      patient.age = computeAgeFromDob(input.dob);
    }
    if (input.gender !== undefined) patient.gender = input.gender;
    if (input.phone !== undefined) patient.phone = input.phone.trim();
    if (input.address !== undefined) patient.address = input.address.trim();
    if (input.emergencyContactName !== undefined)
      patient.emergencyContactName = input.emergencyContactName.trim();
    if (input.emergencyContactPhone !== undefined)
      patient.emergencyContactPhone = input.emergencyContactPhone.trim();
    if (input.bloodGroup !== undefined) patient.bloodGroup = input.bloodGroup.trim() || 'Unknown';
    patient.updatedAt = new Date().toISOString();
    this.persist();
    return patient;
  }

  async getPatientProfile(id: number): Promise<PatientProfileData> {
    const patient = this.state.patients.find((p) => p.id === id);
    if (!patient) throw new HttpError(404, 'Patient not found.');
    const appointments = this.state.appointments
      .filter((a) => a.patientId === id)
      .sort((a, b) => b.id - a.id);
    const consultations = this.state.consultations
      .filter((c) => c.patientId === id)
      .sort((a, b) => b.id - a.id);
    const admissions = this.state.admissions
      .filter((a) => a.patientId === id)
      .sort((a, b) => b.id - a.id);
    const bills = this.state.bills
      .filter((b) => b.patientId === id)
      .sort((a, b) => b.id - a.id)
      .map((b) => this.hydrateBill(b));
    const discharges = this.state.discharges
      .filter((d) => d.patientId === id)
      .sort((a, b) => b.id - a.id);
    return { patient, appointments, consultations, admissions, bills, discharges };
  }

  async listDoctors(): Promise<Doctor[]> {
    return [...this.state.doctors].sort((a, b) => a.id - b.id);
  }

  async createDoctor(input: CreateDoctorInput): Promise<Doctor> {
    this.state.counters.doctors += 1;
    const doctor: Doctor = {
      id: this.state.counters.doctors,
      name: input.name.trim(),
      department: input.department.trim(),
      speciality: input.speciality.trim(),
      qualification: input.qualification.trim(),
      phone: input.phone.trim(),
      consultationFee: roundMoney(input.consultationFee),
      availabilityDays: input.availabilityDays.trim(),
      availabilityHours: input.availabilityHours.trim(),
      active: input.active ?? true,
      createdAt: new Date().toISOString(),
    };
    this.state.doctors.push(doctor);
    this.persist();
    return doctor;
  }

  async updateDoctor(id: number, input: Partial<CreateDoctorInput>): Promise<Doctor> {
    const doctor = this.state.doctors.find((d) => d.id === id);
    if (!doctor) throw new HttpError(404, 'Doctor not found.');
    if (input.name !== undefined) doctor.name = input.name.trim();
    if (input.department !== undefined) doctor.department = input.department.trim();
    if (input.speciality !== undefined) doctor.speciality = input.speciality.trim();
    if (input.qualification !== undefined) doctor.qualification = input.qualification.trim();
    if (input.phone !== undefined) doctor.phone = input.phone.trim();
    if (input.consultationFee !== undefined) doctor.consultationFee = roundMoney(input.consultationFee);
    if (input.availabilityDays !== undefined) doctor.availabilityDays = input.availabilityDays.trim();
    if (input.availabilityHours !== undefined) doctor.availabilityHours = input.availabilityHours.trim();
    if (input.active !== undefined) doctor.active = input.active;
    this.persist();
    return doctor;
  }

  async listAppointments(filters?: {
    date?: string;
    status?: string;
    doctorId?: number;
    search?: string;
  }): Promise<Appointment[]> {
    let list = [...this.state.appointments].sort((a, b) => b.id - a.id);
    if (filters?.date) {
      list = list.filter((a) => a.appointmentDate === filters.date);
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((a) => a.status === filters.status);
    }
    if (filters?.doctorId) {
      list = list.filter((a) => a.doctorId === filters.doctorId);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter((a) => {
        const patient = this.state.patients.find((p) => p.id === a.patientId);
        const doctor = this.state.doctors.find((d) => d.id === a.doctorId);
        return (
          a.reason.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q) ||
          (patient &&
            (patient.fullName.toLowerCase().includes(q) ||
              patient.uhid.toLowerCase().includes(q))) ||
          (doctor && doctor.name.toLowerCase().includes(q))
        );
      });
    }
    return list;
  }

  async createAppointment(input: CreateAppointmentInput): Promise<Appointment> {
    const patient = this.state.patients.find((p) => p.id === input.patientId);
    if (!patient) throw new HttpError(404, 'Selected patient not found.');
    const doctor = this.state.doctors.find((d) => d.id === input.doctorId);
    if (!doctor) throw new HttpError(404, 'Selected doctor not found.');
    if (!doctor.active) {
      throw new HttpError(400, 'Selected doctor is currently marked unavailable.');
    }

    const conflict = this.state.appointments.find(
      (a) =>
        a.doctorId === input.doctorId &&
        a.appointmentDate === input.appointmentDate &&
        a.timeSlot === input.timeSlot &&
        a.status !== 'Cancelled'
    );
    if (conflict) {
      throw new HttpError(
        409,
        `Duplicate slot blocked: ${doctor.name} already has an appointment on ${input.appointmentDate} at ${input.timeSlot}.`
      );
    }

    this.state.counters.appointments += 1;
    const now = new Date().toISOString();
    const appointment: Appointment = {
      id: this.state.counters.appointments,
      patientId: input.patientId,
      doctorId: input.doctorId,
      department: input.department?.trim() || doctor.department,
      appointmentDate: input.appointmentDate,
      timeSlot: input.timeSlot,
      status: 'Booked',
      reason: input.reason.trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.state.appointments.push(appointment);
    this.persist();
    return appointment;
  }

  async updateAppointmentStatus(id: number, status: AppointmentStatus): Promise<Appointment> {
    const appt = this.state.appointments.find((a) => a.id === id);
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    appt.status = status;
    appt.updatedAt = new Date().toISOString();
    this.persist();
    return appt;
  }

  async listConsultations(filters?: {
    appointmentId?: number;
    patientId?: number;
  }): Promise<Consultation[]> {
    let list = [...this.state.consultations].sort((a, b) => b.id - a.id);
    if (filters?.appointmentId) {
      list = list.filter((c) => c.appointmentId === filters.appointmentId);
    }
    if (filters?.patientId) {
      list = list.filter((c) => c.patientId === filters.patientId);
    }
    return list;
  }

  async saveConsultation(input: SaveConsultationInput, actor: UserPublic): Promise<Consultation> {
    const appt = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) throw new HttpError(404, 'Appointment not found.');
    if (appt.status === 'Cancelled') {
      throw new HttpError(400, 'Cannot record consultation for a cancelled appointment.');
    }
    const now = new Date().toISOString();
    let existing = this.state.consultations.find((c) => c.appointmentId === input.appointmentId);
    if (existing) {
      existing.symptoms = input.symptoms.trim();
      existing.diagnosis = input.diagnosis.trim();
      existing.visitNotes = input.visitNotes.trim();
      existing.advice = input.advice.trim();
      existing.prescriptions = input.prescriptions;
      existing.updatedAt = now;
    } else {
      this.state.counters.consultations += 1;
      existing = {
        id: this.state.counters.consultations,
        appointmentId: appt.id,
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        symptoms: input.symptoms.trim(),
        diagnosis: input.diagnosis.trim(),
        visitNotes: input.visitNotes.trim(),
        advice: input.advice.trim(),
        prescriptions: input.prescriptions,
        createdAt: now,
        updatedAt: now,
      };
      this.state.consultations.push(existing);
    }

    if (input.completeAppointment !== false) {
      appt.status = 'Completed';
      appt.updatedAt = now;
    }
    this.logAudit(
      actor,
      'CONSULTATION_SAVED',
      'Consultation',
      existing.id,
      `Consultation recorded for appointment #${appt.id} (diagnosis: ${existing.diagnosis})`
    );
    this.persist();
    return existing;
  }

  async listBeds(filters?: { status?: string; wardName?: string }): Promise<WardBed[]> {
    let list = [...this.state.beds].sort((a, b) => a.id - b.id);
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((b) => b.status === filters.status);
    }
    if (filters?.wardName && filters.wardName !== 'All') {
      list = list.filter((b) => b.wardName === filters.wardName);
    }
    return list;
  }

  async createBed(input: CreateBedInput): Promise<WardBed> {
    if (
      this.state.beds.some(
        (b) => b.bedNumber.toLowerCase() === input.bedNumber.trim().toLowerCase()
      )
    ) {
      throw new HttpError(409, `Bed ${input.bedNumber} already exists.`);
    }
    this.state.counters.beds += 1;
    const bed: WardBed = {
      id: this.state.counters.beds,
      wardName: input.wardName.trim(),
      roomNumber: input.roomNumber.trim(),
      bedNumber: input.bedNumber.trim().toUpperCase(),
      bedType: input.bedType,
      dailyRate: roundMoney(input.dailyRate),
      status: 'Available',
      updatedAt: new Date().toISOString(),
    };
    this.state.beds.push(bed);
    this.persist();
    return bed;
  }

  async updateBedStatus(id: number, status: BedStatus): Promise<WardBed> {
    const bed = this.state.beds.find((b) => b.id === id);
    if (!bed) throw new HttpError(404, 'Bed not found.');
    const activeAdm = this.state.admissions.find(
      (a) => a.bedId === id && a.status === 'Admitted'
    );
    if (activeAdm && status !== 'Occupied') {
      throw new HttpError(
        409,
        `Bed ${bed.bedNumber} is allocated to active admission ${activeAdm.admissionCode}. Discharge or transfer the patient first.`
      );
    }
    if (!activeAdm && status === 'Occupied') {
      throw new HttpError(
        409,
        'Beds can only become Occupied through an IPD admission or patient transfer.'
      );
    }
    bed.status = status;
    bed.updatedAt = new Date().toISOString();
    this.persist();
    return bed;
  }

  async listAdmissions(status?: string): Promise<Admission[]> {
    let list = [...this.state.admissions].sort((a, b) => b.id - a.id);
    if (status && status !== 'All') {
      list = list.filter((a) => a.status === status);
    }
    return list;
  }

  async createAdmission(input: CreateAdmissionInput, actor: UserPublic): Promise<Admission> {
    const patient = this.state.patients.find((p) => p.id === input.patientId);
    if (!patient) throw new HttpError(404, 'Patient not found.');

    const existingActive = this.state.admissions.find(
      (a) => a.patientId === input.patientId && a.status === 'Admitted'
    );
    if (existingActive) {
      throw new HttpError(
        409,
        `Patient ${patient.fullName} already has an active IPD admission (${existingActive.admissionCode}).`
      );
    }

    const doctor = this.state.doctors.find((d) => d.id === input.doctorId);
    if (!doctor) throw new HttpError(404, 'Attending doctor not found.');

    const bed = this.state.beds.find((b) => b.id === input.bedId);
    if (!bed) throw new HttpError(404, 'Selected bed not found.');
    if (bed.status !== 'Available') {
      throw new HttpError(
        409,
        `Bed ${bed.bedNumber} cannot be allocated because its status is ${bed.status}.`
      );
    }

    this.state.counters.admissions += 1;
    const id = this.state.counters.admissions;
    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const admission: Admission = {
      id,
      admissionCode: `ADM-${year}-${String(id).padStart(4, '0')}`,
      patientId: input.patientId,
      doctorId: input.doctorId,
      bedId: input.bedId,
      department: input.department?.trim() || doctor.department,
      admissionAt: input.admissionAt || now,
      reason: input.reason.trim(),
      status: 'Admitted',
      dischargedAt: null,
      createdAt: now,
    };
    bed.status = 'Occupied';
    bed.updatedAt = now;
    this.state.admissions.push(admission);
    this.logAudit(
      actor,
      'PATIENT_ADMITTED',
      'Admission',
      admission.id,
      `Admitted ${patient.uhid} to bed ${bed.bedNumber} under ${doctor.name}`
    );
    this.persist();
    return admission;
  }

  async transferAdmissionBed(
    admissionId: number,
    newBedId: number,
    actor: UserPublic
  ): Promise<Admission> {
    const admission = this.state.admissions.find((a) => a.id === admissionId);
    if (!admission) throw new HttpError(404, 'Admission not found.');
    if (admission.status !== 'Admitted') {
      throw new HttpError(400, 'Cannot transfer bed for a discharged patient.');
    }
    const newBed = this.state.beds.find((b) => b.id === newBedId);
    if (!newBed) throw new HttpError(404, 'Target bed not found.');
    if (newBed.status !== 'Available') {
      throw new HttpError(
        409,
        `Target bed ${newBed.bedNumber} is not available (current status: ${newBed.status}).`
      );
    }
    const oldBed = this.state.beds.find((b) => b.id === admission.bedId);
    const now = new Date().toISOString();
    if (oldBed) {
      oldBed.status = 'Cleaning';
      oldBed.updatedAt = now;
    }
    newBed.status = 'Occupied';
    newBed.updatedAt = now;
    admission.bedId = newBed.id;
    this.logAudit(
      actor,
      'BED_TRANSFERRED',
      'Admission',
      admission.id,
      `Transferred ${admission.admissionCode} from ${oldBed?.bedNumber ?? 'N/A'} to ${newBed.bedNumber}`
    );
    this.persist();
    return admission;
  }

  async listBills(filters?: {
    status?: string;
    patientId?: number;
    search?: string;
  }): Promise<Array<Bill & { items: BillItem[]; payments: Payment[] }>> {
    let list = [...this.state.bills].sort((a, b) => b.id - a.id);
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((b) => b.paymentStatus === filters.status);
    }
    if (filters?.patientId) {
      list = list.filter((b) => b.patientId === filters.patientId);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter((b) => {
        const patient = this.state.patients.find((p) => p.id === b.patientId);
        return (
          b.billNumber.toLowerCase().includes(q) ||
          (patient &&
            (patient.fullName.toLowerCase().includes(q) ||
              patient.uhid.toLowerCase().includes(q)))
        );
      });
    }
    return list.map((b) => this.hydrateBill(b));
  }

  async createBill(
    input: CreateBillInput
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }> {
    const patient = this.state.patients.find((p) => p.id === input.patientId);
    if (!patient) throw new HttpError(404, 'Patient not found.');
    if (input.admissionId) {
      const adm = this.state.admissions.find((a) => a.id === input.admissionId);
      if (!adm) throw new HttpError(404, 'Admission not found.');
    }

    this.state.counters.bills += 1;
    const id = this.state.counters.bills;
    const now = new Date().toISOString();
    const year = new Date().getFullYear();

    let bill: Bill = {
      id,
      billNumber: `INV-${year}-${String(id).padStart(4, '0')}`,
      patientId: input.patientId,
      admissionId: input.admissionId ?? null,
      appointmentId: input.appointmentId ?? null,
      subtotal: 0,
      discountPercent: Math.min(100, Math.max(0, input.discountPercent ?? 0)),
      discountAmount: 0,
      taxPercent: Math.min(50, Math.max(0, input.taxPercent ?? 5)),
      taxAmount: 0,
      grandTotal: 0,
      paidAmount: 0,
      balance: 0,
      paymentStatus: 'Unpaid',
      createdAt: now,
      updatedAt: now,
    };

    const createdItems: BillItem[] = [];
    for (const rawItem of input.items ?? []) {
      this.state.counters.billItems += 1;
      const qty = Math.max(1, Math.floor(rawItem.quantity));
      const unitPrice = roundMoney(Math.max(0, rawItem.unitPrice));
      const item: BillItem = {
        id: this.state.counters.billItems,
        billId: id,
        category: rawItem.category,
        description: rawItem.description.trim(),
        quantity: qty,
        unitPrice,
        lineTotal: roundMoney(qty * unitPrice),
        createdAt: now,
      };
      this.state.billItems.push(item);
      createdItems.push(item);
    }

    bill = recalculateBill(bill, createdItems, []);
    this.state.bills.push(bill);
    this.persist();
    return this.hydrateBill(bill);
  }

  async addBillItem(
    billId: number,
    input: AddBillItemInput
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }> {
    const idx = this.state.bills.findIndex((b) => b.id === billId);
    if (idx === -1) throw new HttpError(404, 'Bill not found.');
    const qty = Math.max(1, Math.floor(input.quantity));
    const unitPrice = roundMoney(input.unitPrice);
    if (unitPrice < 0) throw new HttpError(400, 'Unit price cannot be negative.');

    this.state.counters.billItems += 1;
    const item: BillItem = {
      id: this.state.counters.billItems,
      billId,
      category: input.category,
      description: input.description.trim(),
      quantity: qty,
      unitPrice,
      lineTotal: roundMoney(qty * unitPrice),
      createdAt: new Date().toISOString(),
    };
    this.state.billItems.push(item);
    const items = this.state.billItems.filter((i) => i.billId === billId);
    const payments = this.state.payments.filter((p) => p.billId === billId);
    this.state.bills[idx] = recalculateBill(this.state.bills[idx], items, payments);
    this.persist();
    return this.hydrateBill(this.state.bills[idx]);
  }

  async removeBillItem(
    billId: number,
    itemId: number
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }> {
    const idx = this.state.bills.findIndex((b) => b.id === billId);
    if (idx === -1) throw new HttpError(404, 'Bill not found.');
    const itemIdx = this.state.billItems.findIndex(
      (i) => i.id === itemId && i.billId === billId
    );
    if (itemIdx === -1) throw new HttpError(404, 'Bill item not found.');
    this.state.billItems.splice(itemIdx, 1);
    const items = this.state.billItems.filter((i) => i.billId === billId);
    const payments = this.state.payments.filter((p) => p.billId === billId);
    this.state.bills[idx] = recalculateBill(this.state.bills[idx], items, payments);
    this.persist();
    return this.hydrateBill(this.state.bills[idx]);
  }

  async updateBillRates(
    billId: number,
    discountPercent: number,
    taxPercent: number
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }> {
    const idx = this.state.bills.findIndex((b) => b.id === billId);
    if (idx === -1) throw new HttpError(404, 'Bill not found.');
    const bill = {
      ...this.state.bills[idx],
      discountPercent: Math.min(100, Math.max(0, roundMoney(discountPercent))),
      taxPercent: Math.min(50, Math.max(0, roundMoney(taxPercent))),
    };
    const items = this.state.billItems.filter((i) => i.billId === billId);
    const payments = this.state.payments.filter((p) => p.billId === billId);
    this.state.bills[idx] = recalculateBill(bill, items, payments);
    this.persist();
    return this.hydrateBill(this.state.bills[idx]);
  }

  async recordPayment(
    billId: number,
    input: RecordPaymentInput,
    actor: UserPublic
  ): Promise<Bill & { items: BillItem[]; payments: Payment[] }> {
    const idx = this.state.bills.findIndex((b) => b.id === billId);
    if (idx === -1) throw new HttpError(404, 'Bill not found.');
    const bill = this.state.bills[idx];
    const amount = roundMoney(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(400, 'Payment amount must be greater than 0.');
    }
    if (amount > bill.balance + 0.01) {
      throw new HttpError(
        400,
        `Payment exceeds outstanding balance (${bill.balance.toFixed(2)}).`
      );
    }

    this.state.counters.payments += 1;
    const payment: Payment = {
      id: this.state.counters.payments,
      billId,
      amount: Math.min(amount, bill.balance),
      mode: input.mode,
      reference: input.reference.trim() || `PAY-${Date.now()}`,
      paidAt: new Date().toISOString(),
      recordedByUserId: actor.id,
    };
    this.state.payments.push(payment);
    const items = this.state.billItems.filter((i) => i.billId === billId);
    const payments = this.state.payments.filter((p) => p.billId === billId);
    this.state.bills[idx] = recalculateBill(bill, items, payments);
    this.logAudit(
      actor,
      'PAYMENT_RECORDED',
      'Bill',
      bill.id,
      `Recorded ${payment.mode} payment of ${payment.amount.toFixed(2)} for ${bill.billNumber}`
    );
    this.persist();
    return this.hydrateBill(this.state.bills[idx]);
  }

  async listDischarges(): Promise<Discharge[]> {
    return [...this.state.discharges].sort((a, b) => b.id - a.id);
  }

  async finalizeDischarge(input: FinalizeDischargeInput, actor: UserPublic): Promise<Discharge> {
    const admission = this.state.admissions.find((a) => a.id === input.admissionId);
    if (!admission) throw new HttpError(404, 'Admission record not found.');
    if (admission.status === 'Discharged') {
      throw new HttpError(409, 'This admission has already been discharged.');
    }

    const linkedBills = this.state.bills.filter(
      (b) =>
        b.admissionId === admission.id ||
        (b.admissionId === null && b.patientId === admission.patientId && b.balance > 0)
    );
    const primaryBill =
      this.state.bills.find((b) => b.admissionId === admission.id) ?? linkedBills[0] ?? null;
    const totalPending = roundMoney(linkedBills.reduce((s, b) => s + b.balance, 0));

    let adminOverride = false;
    let overrideReason: string | null = null;
    let overrideByUserId: number | null = null;
    let overrideByName: string | null = null;

    if (totalPending > 0) {
      if (!input.adminOverride) {
        throw new HttpError(
          409,
          `Discharge blocked: Patient has an outstanding balance of INR ${totalPending.toFixed(
            2
          )}. Settle all dues or request an audited Admin override.`
        );
      }
      if (actor.role !== 'ADMIN') {
        throw new HttpError(
          403,
          'Only an Admin user can authorize a discharge override with pending dues.'
        );
      }
      if (!input.overrideReason || input.overrideReason.trim().length < 5) {
        throw new HttpError(
          400,
          'An audit reason (minimum 5 characters) is mandatory for an Admin discharge override.'
        );
      }
      adminOverride = true;
      overrideReason = input.overrideReason.trim();
      overrideByUserId = actor.id;
      overrideByName = actor.name;
    }

    const now = new Date().toISOString();
    const dischargeAt = input.dischargeAt || now;
    this.state.counters.discharges += 1;
    const discharge: Discharge = {
      id: this.state.counters.discharges,
      admissionId: admission.id,
      patientId: admission.patientId,
      billId: primaryBill?.id ?? null,
      dischargeAt,
      finalDiagnosis: input.finalDiagnosis.trim(),
      summary: input.summary.trim(),
      advice: input.advice.trim(),
      followUpDate: input.followUpDate,
      finalStatus: adminOverride ? 'Finalized (Admin Override)' : 'Finalized',
      adminOverride,
      overrideReason,
      overrideByUserId,
      overrideByName,
      createdAt: now,
    };

    admission.status = 'Discharged';
    admission.dischargedAt = dischargeAt;

    const bed = this.state.beds.find((b) => b.id === admission.bedId);
    if (bed) {
      bed.status = 'Available';
      bed.updatedAt = now;
    }

    this.state.discharges.push(discharge);
    this.logAudit(
      actor,
      adminOverride ? 'DISCHARGE_ADMIN_OVERRIDE' : 'DISCHARGE_FINALIZED',
      'Discharge',
      discharge.id,
      adminOverride
        ? `Admin override discharge for ${admission.admissionCode} with pending balance ${totalPending.toFixed(
            2
          )}. Reason: ${overrideReason}`
        : `Finalized discharge for ${admission.admissionCode}; bed ${bed?.bedNumber ?? ''} released to Available.`
    );

    this.persist();
    return discharge;
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    return [...this.state.auditLogs];
  }
}

class MySqlHimsStore implements HimsStore {
  mode: 'mysql' = 'mysql';
  private pool: mysql.Pool;

  constructor() {
    this.pool = mysql.createPool({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
      database: process.env.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
    });
  }

  async init(): Promise<void> {
    const schemaStatements = [
      `CREATE TABLE IF NOT EXISTS doctors (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        department VARCHAR(80) NOT NULL,
        speciality VARCHAR(120) NOT NULL,
        qualification VARCHAR(120) NOT NULL,
        phone VARCHAR(24) NOT NULL,
        consultation_fee DECIMAL(10,2) NOT NULL DEFAULT 500.00,
        availability_days VARCHAR(120) NOT NULL,
        availability_hours VARCHAR(120) NOT NULL,
        active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS users (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('ADMIN','RECEPTION','DOCTOR','NURSE','BILLING','LAB') NOT NULL,
        doctor_id BIGINT NULL,
        active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_users_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS patients (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        uhid VARCHAR(32) NOT NULL UNIQUE,
        full_name VARCHAR(140) NOT NULL,
        dob DATE NOT NULL,
        age INT NOT NULL,
        gender ENUM('Male','Female','Other') NOT NULL,
        phone VARCHAR(24) NOT NULL,
        address VARCHAR(255) NOT NULL,
        emergency_contact_name VARCHAR(120) NOT NULL,
        emergency_contact_phone VARCHAR(24) NOT NULL,
        blood_group VARCHAR(12) NOT NULL DEFAULT 'Unknown',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS appointments (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        patient_id BIGINT NOT NULL,
        doctor_id BIGINT NOT NULL,
        department VARCHAR(80) NOT NULL,
        appointment_date DATE NOT NULL,
        time_slot VARCHAR(16) NOT NULL,
        status ENUM('Booked','Confirmed','Checked-in','Completed','Cancelled') NOT NULL DEFAULT 'Booked',
        reason VARCHAR(255) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS consultations (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        appointment_id BIGINT NOT NULL UNIQUE,
        patient_id BIGINT NOT NULL,
        doctor_id BIGINT NOT NULL,
        symptoms TEXT NOT NULL,
        diagnosis VARCHAR(255) NOT NULL,
        visit_notes TEXT NOT NULL,
        advice TEXT NOT NULL,
        prescriptions_json JSON NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS wards_beds (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        ward_name VARCHAR(80) NOT NULL,
        room_number VARCHAR(32) NOT NULL,
        bed_number VARCHAR(32) NOT NULL UNIQUE,
        bed_type ENUM('General','Semi-Private','Private','ICU') NOT NULL,
        daily_rate DECIMAL(10,2) NOT NULL,
        status ENUM('Available','Occupied','Cleaning','Maintenance') NOT NULL DEFAULT 'Available',
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS admissions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        admission_code VARCHAR(32) NOT NULL UNIQUE,
        patient_id BIGINT NOT NULL,
        doctor_id BIGINT NOT NULL,
        bed_id BIGINT NOT NULL,
        department VARCHAR(80) NOT NULL,
        admission_at DATETIME NOT NULL,
        reason VARCHAR(255) NOT NULL,
        status ENUM('Admitted','Discharged') NOT NULL DEFAULT 'Admitted',
        discharged_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS bills (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        bill_number VARCHAR(32) NOT NULL UNIQUE,
        patient_id BIGINT NOT NULL,
        admission_id BIGINT NULL,
        appointment_id BIGINT NULL,
        subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        tax_percent DECIMAL(5,2) NOT NULL DEFAULT 5.00,
        tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        grand_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        payment_status ENUM('Unpaid','Partially Paid','Paid') NOT NULL DEFAULT 'Unpaid',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS bill_items (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        bill_id BIGINT NOT NULL,
        category ENUM('Consultation','Room/Bed','Procedure','Lab','Pharmacy','Other') NOT NULL,
        description VARCHAR(255) NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        unit_price DECIMAL(10,2) NOT NULL,
        line_total DECIMAL(12,2) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS payments (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        bill_id BIGINT NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        mode ENUM('Cash','Card','UPI','Bank Transfer','Insurance') NOT NULL,
        reference VARCHAR(120) NOT NULL,
        paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        recorded_by_user_id BIGINT NOT NULL
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS discharges (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        admission_id BIGINT NOT NULL UNIQUE,
        patient_id BIGINT NOT NULL,
        bill_id BIGINT NULL,
        discharge_at DATETIME NOT NULL,
        final_diagnosis VARCHAR(255) NOT NULL,
        summary TEXT NOT NULL,
        advice TEXT NOT NULL,
        follow_up_date DATE NOT NULL,
        final_status ENUM('Finalized','Finalized (Admin Override)') NOT NULL,
        admin_override TINYINT(1) NOT NULL DEFAULT 0,
        override_reason VARCHAR(255) NULL,
        override_by_user_id BIGINT NULL,
        override_by_name VARCHAR(120) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        actor_user_id BIGINT NOT NULL,
        actor_name VARCHAR(120) NOT NULL,
        actor_role VARCHAR(32) NOT NULL,
        action VARCHAR(80) NOT NULL,
        entity_type VARCHAR(64) NOT NULL,
        entity_id BIGINT NOT NULL,
        details TEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`,
    ];

    for (const ddl of schemaStatements) {
      await this.pool.execute(ddl);
    }

    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM users'
    );
    if ((rows[0]?.cnt ?? 0) === 0) {
      const seed = buildInitialSeedState();
      for (const d of seed.doctors) {
        await this.pool.execute(
          `INSERT INTO doctors (id, name, department, speciality, qualification, phone, consultation_fee, availability_days, availability_hours, active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [d.id, d.name, d.department, d.speciality, d.qualification, d.phone, d.consultationFee, d.availabilityDays, d.availabilityHours, d.active ? 1 : 0]
        );
      }
      for (const u of seed.users) {
        await this.pool.execute(
          `INSERT INTO users (id, name, email, password_hash, role, doctor_id, active)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [u.id, u.name, u.email, u.passwordHash, u.role, u.doctorId, u.active ? 1 : 0]
        );
      }
      for (const p of seed.patients) {
        await this.pool.execute(
          `INSERT INTO patients (id, uhid, full_name, dob, age, gender, phone, address, emergency_contact_name, emergency_contact_phone, blood_group)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [p.id, p.uhid, p.fullName, p.dob, p.age, p.gender, p.phone, p.address, p.emergencyContactName, p.emergencyContactPhone, p.bloodGroup]
        );
      }
      for (const b of seed.beds) {
        await this.pool.execute(
          `INSERT INTO wards_beds (id, ward_name, room_number, bed_number, bed_type, daily_rate, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [b.id, b.wardName, b.roomNumber, b.bedNumber, b.bedType, b.dailyRate, b.status]
        );
      }
      for (const a of seed.appointments) {
        await this.pool.execute(
          `INSERT INTO appointments (id, patient_id, doctor_id, department, appointment_date, time_slot, status, reason)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [a.id, a.patientId, a.doctorId, a.department, a.appointmentDate, a.timeSlot, a.status, a.reason]
        );
      }
      for (const adm of seed.admissions) {
        await this.pool.execute(
          `INSERT INTO admissions (id, admission_code, patient_id, doctor_id, bed_id, department, admission_at, reason, status)
           VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          [adm.id, adm.admissionCode, adm.patientId, adm.doctorId, adm.bedId, adm.department, adm.reason, adm.status]
        );
      }
      for (const bill of seed.bills) {
        await this.pool.execute(
          `INSERT INTO bills (id, bill_number, patient_id, admission_id, appointment_id, subtotal, discount_percent, discount_amount, tax_percent, tax_amount, grand_total, paid_amount, balance, payment_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [bill.id, bill.billNumber, bill.patientId, bill.admissionId, bill.appointmentId, bill.subtotal, bill.discountPercent, bill.discountAmount, bill.taxPercent, bill.taxAmount, bill.grandTotal, bill.paidAmount, bill.balance, bill.paymentStatus]
        );
      }
      for (const item of seed.billItems) {
        await this.pool.execute(
          `INSERT INTO bill_items (id, bill_id, category, description, quantity, unit_price, line_total)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [item.id, item.billId, item.category, item.description, item.quantity, item.unitPrice, item.lineTotal]
        );
      }
      for (const pay of seed.payments) {
        await this.pool.execute(
          `INSERT INTO payments (id, bill_id, amount, mode, reference, recorded_by_user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [pay.id, pay.billId, pay.amount, pay.mode, pay.reference, pay.recordedByUserId]
        );
      }
    }
  }

  private mapUser(row: mysql.RowDataPacket): StoredUser {
    return {
      id: Number(row.id),
      name: String(row.name),
      email: String(row.email),
      passwordHash: String(row.password_hash),
      role: row.role as UserRole,
      doctorId: row.doctor_id ? Number(row.doctor_id) : null,
      active: Boolean(row.active),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapPatient(row: mysql.RowDataPacket): Patient {
    return {
      id: Number(row.id),
      uhid: String(row.uhid),
      fullName: String(row.full_name),
      dob: new Date(row.dob).toISOString().slice(0, 10),
      age: Number(row.age),
      gender: row.gender as Gender,
      phone: String(row.phone),
      address: String(row.address),
      emergencyContactName: String(row.emergency_contact_name),
      emergencyContactPhone: String(row.emergency_contact_phone),
      bloodGroup: String(row.blood_group),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapDoctor(row: mysql.RowDataPacket): Doctor {
    return {
      id: Number(row.id),
      name: String(row.name),
      department: String(row.department),
      speciality: String(row.speciality),
      qualification: String(row.qualification),
      phone: String(row.phone),
      consultationFee: Number(row.consultation_fee),
      availabilityDays: String(row.availability_days),
      availabilityHours: String(row.availability_hours),
      active: Boolean(row.active),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapAppointment(row: mysql.RowDataPacket): Appointment {
    return {
      id: Number(row.id),
      patientId: Number(row.patient_id),
      doctorId: Number(row.doctor_id),
      department: String(row.department),
      appointmentDate: new Date(row.appointment_date).toISOString().slice(0, 10),
      timeSlot: String(row.time_slot),
      status: row.status as AppointmentStatus,
      reason: String(row.reason),
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapConsultation(row: mysql.RowDataPacket): Consultation {
    let prescriptions: PrescriptionItem[] = [];
    try {
      prescriptions =
        typeof row.prescriptions_json === 'string'
          ? JSON.parse(row.prescriptions_json)
          : (row.prescriptions_json as PrescriptionItem[]);
    } catch {
      prescriptions = [];
    }
    return {
      id: Number(row.id),
      appointmentId: Number(row.appointment_id),
      patientId: Number(row.patient_id),
      doctorId: Number(row.doctor_id),
      symptoms: String(row.symptoms),
      diagnosis: String(row.diagnosis),
      visitNotes: String(row.visit_notes),
      advice: String(row.advice),
      prescriptions,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapBed(row: mysql.RowDataPacket): WardBed {
    return {
      id: Number(row.id),
      wardName: String(row.ward_name),
      roomNumber: String(row.room_number),
      bedNumber: String(row.bed_number),
      bedType: row.bed_type as BedType,
      dailyRate: Number(row.daily_rate),
      status: row.status as BedStatus,
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapAdmission(row: mysql.RowDataPacket): Admission {
    return {
      id: Number(row.id),
      admissionCode: String(row.admission_code),
      patientId: Number(row.patient_id),
      doctorId: Number(row.doctor_id),
      bedId: Number(row.bed_id),
      department: String(row.department),
      admissionAt: new Date(row.admission_at).toISOString(),
      reason: String(row.reason),
      status: row.status as Admission['status'],
      dischargedAt: row.discharged_at ? new Date(row.discharged_at).toISOString() : null,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapBill(row: mysql.RowDataPacket): Bill {
    return {
      id: Number(row.id),
      billNumber: String(row.bill_number),
      patientId: Number(row.patient_id),
      admissionId: row.admission_id ? Number(row.admission_id) : null,
      appointmentId: row.appointment_id ? Number(row.appointment_id) : null,
      subtotal: Number(row.subtotal),
      discountPercent: Number(row.discount_percent),
      discountAmount: Number(row.discount_amount),
      taxPercent: Number(row.tax_percent),
      taxAmount: Number(row.tax_amount),
      grandTotal: Number(row.grand_total),
      paidAmount: Number(row.paid_amount),
      balance: Number(row.balance),
      paymentStatus: row.payment_status as Bill['paymentStatus'],
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  private mapBillItem(row: mysql.RowDataPacket): BillItem {
    return {
      id: Number(row.id),
      billId: Number(row.bill_id),
      category: row.category as BillItemCategory,
      description: String(row.description),
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
      lineTotal: Number(row.line_total),
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private mapPayment(row: mysql.RowDataPacket): Payment {
    return {
      id: Number(row.id),
      billId: Number(row.bill_id),
      amount: Number(row.amount),
      mode: row.mode as PaymentMode,
      reference: String(row.reference),
      paidAt: new Date(row.paid_at).toISOString(),
      recordedByUserId: Number(row.recorded_by_user_id),
    };
  }

  private mapDischarge(row: mysql.RowDataPacket): Discharge {
    return {
      id: Number(row.id),
      admissionId: Number(row.admission_id),
      patientId: Number(row.patient_id),
      billId: row.bill_id ? Number(row.bill_id) : null,
      dischargeAt: new Date(row.discharge_at).toISOString(),
      finalDiagnosis: String(row.final_diagnosis),
      summary: String(row.summary),
      advice: String(row.advice),
      followUpDate: new Date(row.follow_up_date).toISOString().slice(0, 10),
      finalStatus: row.final_status as Discharge['finalStatus'],
      adminOverride: Boolean(row.admin_override),
      overrideReason: row.override_reason ? String(row.override_reason) : null,
      overrideByUserId: row.override_by_user_id ? Number(row.override_by_user_id) : null,
      overrideByName: row.override_by_name ? String(row.override_by_name) : null,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  private async logAudit(
    conn: mysql.PoolConnection | mysql.Pool,
    actor: UserPublic,
    action: string,
    entityType: string,
    entityId: number,
    details: string
  ): Promise<void> {
    await conn.execute(
      `INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [actor.id, actor.name, actor.role, action, entityType, entityId, details]
    );
  }

  private async hydrateBills(billRows: mysql.RowDataPacket[]) {
    const bills = billRows.map((r) => this.mapBill(r));
    if (bills.length === 0) return [];
    const ids = bills.map((b) => b.id);
    const placeholders = ids.map(() => '?').join(',');
    const [itemRows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM bill_items WHERE bill_id IN (${placeholders}) ORDER BY id ASC`,
      ids
    );
    const [payRows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM payments WHERE bill_id IN (${placeholders}) ORDER BY id ASC`,
      ids
    );
    const items = itemRows.map((r) => this.mapBillItem(r));
    const payments = payRows.map((r) => this.mapPayment(r));
    return bills.map((b) => ({
      ...b,
      items: items.filter((i) => i.billId === b.id),
      payments: payments.filter((p) => p.billId === b.id),
    }));
  }

  private async recalcBillInConn(conn: mysql.PoolConnection, billId: number) {
    const [bRows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT * FROM bills WHERE id = ?',
      [billId]
    );
    if (!bRows[0]) throw new HttpError(404, 'Bill not found.');
    const [iRows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT * FROM bill_items WHERE bill_id = ?',
      [billId]
    );
    const [pRows] = await conn.query<mysql.RowDataPacket[]>(
      'SELECT * FROM payments WHERE bill_id = ?',
      [billId]
    );
    const updated = recalculateBill(
      this.mapBill(bRows[0]),
      iRows.map((r) => this.mapBillItem(r)),
      pRows.map((r) => this.mapPayment(r))
    );
    await conn.execute(
      `UPDATE bills SET subtotal=?, discount_percent=?, discount_amount=?, tax_percent=?, tax_amount=?, grand_total=?, paid_amount=?, balance=?, payment_status=? WHERE id=?`,
      [
        updated.subtotal,
        updated.discountPercent,
        updated.discountAmount,
        updated.taxPercent,
        updated.taxAmount,
        updated.grandTotal,
        updated.paidAmount,
        updated.balance,
        updated.paymentStatus,
        billId,
      ]
    );
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [email.trim()]
    );
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async findUserById(id: number): Promise<UserPublic | null> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    if (!rows[0]) return null;
    const { passwordHash: _omit, ...pub } = this.mapUser(rows[0]);
    return pub;
  }

  async listUsers(): Promise<UserPublic[]> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM users ORDER BY id ASC'
    );
    return rows.map((r) => {
      const { passwordHash: _omit, ...pub } = this.mapUser(r);
      return pub;
    });
  }

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    doctorId?: number | null;
  }): Promise<UserPublic> {
    const existing = await this.findUserByEmail(input.email);
    if (existing) throw new HttpError(409, 'A user with this email already exists.');
    const hash = hashPassword(input.password);
    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      'INSERT INTO users (name, email, password_hash, role, doctor_id, active) VALUES (?, ?, ?, ?, ?, 1)',
      [input.name.trim(), input.email.trim().toLowerCase(), hash, input.role, input.doctorId ?? null]
    );
    const created = await this.findUserById(res.insertId);
    return created!;
  }

  async toggleUserActive(id: number, active: boolean): Promise<UserPublic> {
    await this.pool.execute('UPDATE users SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
    const user = await this.findUserById(id);
    if (!user) throw new HttpError(404, 'User not found.');
    return user;
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const today = todayIsoDate();
    const [[pCnt]] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM patients'
    );
    const [[aCnt]] = await this.pool.query<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM appointments WHERE appointment_date = ? AND status != 'Cancelled'",
      [today]
    );
    const [[bedStats]] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status='Occupied' THEN 1 ELSE 0 END) AS occupied,
              SUM(CASE WHEN status='Available' THEN 1 ELSE 0 END) AS available
       FROM wards_beds`
    );
    const [[admCnt]] = await this.pool.query<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM admissions WHERE status = 'Admitted'"
    );
    const [[dues]] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT COALESCE(SUM(balance), 0) AS total_dues FROM bills WHERE balance > 0'
    );
    return {
      totalPatients: Number(pCnt?.cnt ?? 0),
      todaysAppointments: Number(aCnt?.cnt ?? 0),
      occupiedBeds: Number(bedStats?.occupied ?? 0),
      availableBeds: Number(bedStats?.available ?? 0),
      totalBeds: Number(bedStats?.total ?? 0),
      activeAdmissions: Number(admCnt?.cnt ?? 0),
      pendingDues: roundMoney(Number(dues?.total_dues ?? 0)),
    };
  }

  async listPatients(search?: string): Promise<Patient[]> {
    const q = search?.trim();
    if (!q) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM patients ORDER BY id DESC'
      );
      return rows.map((r) => this.mapPatient(r));
    }
    const like = `%${q}%`;
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM patients WHERE uhid LIKE ? OR full_name LIKE ? OR phone LIKE ? ORDER BY id DESC',
      [like, like, like]
    );
    return rows.map((r) => this.mapPatient(r));
  }

  async createPatient(input: CreatePatientInput): Promise<Patient> {
    const age = computeAgeFromDob(input.dob);
    const tempUhid = `TMP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO patients (uhid, full_name, dob, age, gender, phone, address, emergency_contact_name, emergency_contact_phone, blood_group)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tempUhid,
        input.fullName.trim(),
        input.dob,
        age,
        input.gender,
        input.phone.trim(),
        input.address.trim(),
        input.emergencyContactName.trim(),
        input.emergencyContactPhone.trim(),
        input.bloodGroup?.trim() || 'Unknown',
      ]
    );
    const uhid = `UHID-${new Date().getFullYear()}-${String(res.insertId).padStart(4, '0')}`;
    await this.pool.execute('UPDATE patients SET uhid = ? WHERE id = ?', [uhid, res.insertId]);
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM patients WHERE id = ?',
      [res.insertId]
    );
    return this.mapPatient(rows[0]);
  }

  async updatePatient(id: number, input: Partial<CreatePatientInput>): Promise<Patient> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM patients WHERE id = ?',
      [id]
    );
    if (!rows[0]) throw new HttpError(404, 'Patient not found.');
    const cur = this.mapPatient(rows[0]);
    const dob = input.dob ?? cur.dob;
    await this.pool.execute(
      `UPDATE patients SET full_name=?, dob=?, age=?, gender=?, phone=?, address=?, emergency_contact_name=?, emergency_contact_phone=?, blood_group=? WHERE id=?`,
      [
        input.fullName?.trim() ?? cur.fullName,
        dob,
        computeAgeFromDob(dob),
        input.gender ?? cur.gender,
        input.phone?.trim() ?? cur.phone,
        input.address?.trim() ?? cur.address,
        input.emergencyContactName?.trim() ?? cur.emergencyContactName,
        input.emergencyContactPhone?.trim() ?? cur.emergencyContactPhone,
        input.bloodGroup?.trim() ?? cur.bloodGroup,
        id,
      ]
    );
    const [updated] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM patients WHERE id = ?',
      [id]
    );
    return this.mapPatient(updated[0]);
  }

  async getPatientProfile(id: number): Promise<PatientProfileData> {
    const [pRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM patients WHERE id = ?',
      [id]
    );
    if (!pRows[0]) throw new HttpError(404, 'Patient not found.');
    const [apptRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM appointments WHERE patient_id = ? ORDER BY id DESC',
      [id]
    );
    const [conRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM consultations WHERE patient_id = ? ORDER BY id DESC',
      [id]
    );
    const [admRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM admissions WHERE patient_id = ? ORDER BY id DESC',
      [id]
    );
    const [billRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM bills WHERE patient_id = ? ORDER BY id DESC',
      [id]
    );
    const [disRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM discharges WHERE patient_id = ? ORDER BY id DESC',
      [id]
    );
    return {
      patient: this.mapPatient(pRows[0]),
      appointments: apptRows.map((r) => this.mapAppointment(r)),
      consultations: conRows.map((r) => this.mapConsultation(r)),
      admissions: admRows.map((r) => this.mapAdmission(r)),
      bills: await this.hydrateBills(billRows),
      discharges: disRows.map((r) => this.mapDischarge(r)),
    };
  }

  async listDoctors(): Promise<Doctor[]> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM doctors ORDER BY id ASC'
    );
    return rows.map((r) => this.mapDoctor(r));
  }

  async createDoctor(input: CreateDoctorInput): Promise<Doctor> {
    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO doctors (name, department, speciality, qualification, phone, consultation_fee, availability_days, availability_hours, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name.trim(),
        input.department.trim(),
        input.speciality.trim(),
        input.qualification.trim(),
        input.phone.trim(),
        roundMoney(input.consultationFee),
        input.availabilityDays.trim(),
        input.availabilityHours.trim(),
        input.active === false ? 0 : 1,
      ]
    );
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM doctors WHERE id = ?',
      [res.insertId]
    );
    return this.mapDoctor(rows[0]);
  }

  async updateDoctor(id: number, input: Partial<CreateDoctorInput>): Promise<Doctor> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM doctors WHERE id = ?',
      [id]
    );
    if (!rows[0]) throw new HttpError(404, 'Doctor not found.');
    const cur = this.mapDoctor(rows[0]);
    await this.pool.execute(
      `UPDATE doctors SET name=?, department=?, speciality=?, qualification=?, phone=?, consultation_fee=?, availability_days=?, availability_hours=?, active=? WHERE id=?`,
      [
        input.name?.trim() ?? cur.name,
        input.department?.trim() ?? cur.department,
        input.speciality?.trim() ?? cur.speciality,
        input.qualification?.trim() ?? cur.qualification,
        input.phone?.trim() ?? cur.phone,
        input.consultationFee !== undefined ? roundMoney(input.consultationFee) : cur.consultationFee,
        input.availabilityDays?.trim() ?? cur.availabilityDays,
        input.availabilityHours?.trim() ?? cur.availabilityHours,
        (input.active ?? cur.active) ? 1 : 0,
        id,
      ]
    );
    const [updated] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM doctors WHERE id = ?',
      [id]
    );
    return this.mapDoctor(updated[0]);
  }

  async listAppointments(filters?: {
    date?: string;
    status?: string;
    doctorId?: number;
    search?: string;
  }): Promise<Appointment[]> {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (filters?.date) {
      conds.push('a.appointment_date = ?');
      params.push(filters.date);
    }
    if (filters?.status && filters.status !== 'All') {
      conds.push('a.status = ?');
      params.push(filters.status);
    }
    if (filters?.doctorId) {
      conds.push('a.doctor_id = ?');
      params.push(filters.doctorId);
    }
    if (filters?.search?.trim()) {
      const like = `%${filters.search.trim()}%`;
      conds.push('(p.full_name LIKE ? OR p.uhid LIKE ? OR d.name LIKE ? OR a.reason LIKE ?)');
      params.push(like, like, like, like);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT a.* FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN doctors d ON d.id = a.doctor_id
       ${where} ORDER BY a.id DESC`,
      params
    );
    return rows.map((r) => this.mapAppointment(r));
  }

  async createAppointment(input: CreateAppointmentInput): Promise<Appointment> {
    const [dRows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM doctors WHERE id = ?',
      [input.doctorId]
    );
    if (!dRows[0]) throw new HttpError(404, 'Selected doctor not found.');
    const doctor = this.mapDoctor(dRows[0]);
    if (!doctor.active) throw new HttpError(400, 'Selected doctor is currently unavailable.');

    const [conflicts] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT id FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND time_slot = ? AND status != 'Cancelled' LIMIT 1`,
      [input.doctorId, input.appointmentDate, input.timeSlot]
    );
    if (conflicts.length > 0) {
      throw new HttpError(
        409,
        `Duplicate slot blocked: ${doctor.name} already has an appointment on ${input.appointmentDate} at ${input.timeSlot}.`
      );
    }

    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO appointments (patient_id, doctor_id, department, appointment_date, time_slot, status, reason)
       VALUES (?, ?, ?, ?, ?, 'Booked', ?)`,
      [
        input.patientId,
        input.doctorId,
        input.department?.trim() || doctor.department,
        input.appointmentDate,
        input.timeSlot,
        input.reason.trim(),
      ]
    );
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM appointments WHERE id = ?',
      [res.insertId]
    );
    return this.mapAppointment(rows[0]);
  }

  async updateAppointmentStatus(id: number, status: AppointmentStatus): Promise<Appointment> {
    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      'UPDATE appointments SET status = ? WHERE id = ?',
      [status, id]
    );
    if (res.affectedRows === 0) throw new HttpError(404, 'Appointment not found.');
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM appointments WHERE id = ?',
      [id]
    );
    return this.mapAppointment(rows[0]);
  }

  async listConsultations(filters?: {
    appointmentId?: number;
    patientId?: number;
  }): Promise<Consultation[]> {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (filters?.appointmentId) {
      conds.push('appointment_id = ?');
      params.push(filters.appointmentId);
    }
    if (filters?.patientId) {
      conds.push('patient_id = ?');
      params.push(filters.patientId);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM consultations ${where} ORDER BY id DESC`,
      params
    );
    return rows.map((r) => this.mapConsultation(r));
  }

  async saveConsultation(input: SaveConsultationInput, actor: UserPublic): Promise<Consultation> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [aRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM appointments WHERE id = ?',
        [input.appointmentId]
      );
      if (!aRows[0]) throw new HttpError(404, 'Appointment not found.');
      const appt = this.mapAppointment(aRows[0]);
      if (appt.status === 'Cancelled') {
        throw new HttpError(400, 'Cannot record consultation for a cancelled appointment.');
      }

      const [existing] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT id FROM consultations WHERE appointment_id = ?',
        [appt.id]
      );
      let consultId: number;
      if (existing[0]) {
        consultId = Number(existing[0].id);
        await conn.execute(
          `UPDATE consultations SET symptoms=?, diagnosis=?, visit_notes=?, advice=?, prescriptions_json=? WHERE id=?`,
          [
            input.symptoms.trim(),
            input.diagnosis.trim(),
            input.visitNotes.trim(),
            input.advice.trim(),
            JSON.stringify(input.prescriptions),
            consultId,
          ]
        );
      } else {
        const [ins] = await conn.execute<mysql.ResultSetHeader>(
          `INSERT INTO consultations (appointment_id, patient_id, doctor_id, symptoms, diagnosis, visit_notes, advice, prescriptions_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            appt.id,
            appt.patientId,
            appt.doctorId,
            input.symptoms.trim(),
            input.diagnosis.trim(),
            input.visitNotes.trim(),
            input.advice.trim(),
            JSON.stringify(input.prescriptions),
          ]
        );
        consultId = ins.insertId;
      }

      if (input.completeAppointment !== false) {
        await conn.execute("UPDATE appointments SET status = 'Completed' WHERE id = ?", [appt.id]);
      }
      await this.logAudit(
        conn,
        actor,
        'CONSULTATION_SAVED',
        'Consultation',
        consultId,
        `Consultation recorded for appointment #${appt.id}`
      );
      await conn.commit();
      const [cRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM consultations WHERE id = ?',
        [consultId]
      );
      return this.mapConsultation(cRows[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async listBeds(filters?: { status?: string; wardName?: string }): Promise<WardBed[]> {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (filters?.status && filters.status !== 'All') {
      conds.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.wardName && filters.wardName !== 'All') {
      conds.push('ward_name = ?');
      params.push(filters.wardName);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM wards_beds ${where} ORDER BY id ASC`,
      params
    );
    return rows.map((r) => this.mapBed(r));
  }

  async createBed(input: CreateBedInput): Promise<WardBed> {
    const [dups] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM wards_beds WHERE UPPER(bed_number) = UPPER(?)',
      [input.bedNumber.trim()]
    );
    if (dups.length > 0) throw new HttpError(409, `Bed ${input.bedNumber} already exists.`);
    const [res] = await this.pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO wards_beds (ward_name, room_number, bed_number, bed_type, daily_rate, status)
       VALUES (?, ?, ?, ?, ?, 'Available')`,
      [
        input.wardName.trim(),
        input.roomNumber.trim(),
        input.bedNumber.trim().toUpperCase(),
        input.bedType,
        roundMoney(input.dailyRate),
      ]
    );
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM wards_beds WHERE id = ?',
      [res.insertId]
    );
    return this.mapBed(rows[0]);
  }

  async updateBedStatus(id: number, status: BedStatus): Promise<WardBed> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM wards_beds WHERE id = ?',
      [id]
    );
    if (!rows[0]) throw new HttpError(404, 'Bed not found.');
    const [active] = await this.pool.query<mysql.RowDataPacket[]>(
      "SELECT admission_code FROM admissions WHERE bed_id = ? AND status = 'Admitted' LIMIT 1",
      [id]
    );
    if (active[0] && status !== 'Occupied') {
      throw new HttpError(409, `Bed is currently allocated to ${active[0].admission_code}.`);
    }
    if (!active[0] && status === 'Occupied') {
      throw new HttpError(409, 'Beds can only become Occupied via IPD admission or transfer.');
    }
    await this.pool.execute('UPDATE wards_beds SET status = ? WHERE id = ?', [status, id]);
    const [updated] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM wards_beds WHERE id = ?',
      [id]
    );
    return this.mapBed(updated[0]);
  }

  async listAdmissions(status?: string): Promise<Admission[]> {
    const where = status && status !== 'All' ? 'WHERE status = ?' : '';
    const params = status && status !== 'All' ? [status] : [];
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT * FROM admissions ${where} ORDER BY id DESC`,
      params
    );
    return rows.map((r) => this.mapAdmission(r));
  }

  async createAdmission(input: CreateAdmissionInput, actor: UserPublic): Promise<Admission> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [pRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM patients WHERE id = ?',
        [input.patientId]
      );
      if (!pRows[0]) throw new HttpError(404, 'Patient not found.');

      const [activeAdm] = await conn.query<mysql.RowDataPacket[]>(
        "SELECT admission_code FROM admissions WHERE patient_id = ? AND status = 'Admitted' LIMIT 1",
        [input.patientId]
      );
      if (activeAdm[0]) {
        throw new HttpError(409, `Patient already has an active admission (${activeAdm[0].admission_code}).`);
      }

      const [dRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM doctors WHERE id = ?',
        [input.doctorId]
      );
      if (!dRows[0]) throw new HttpError(404, 'Doctor not found.');

      const [bRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM wards_beds WHERE id = ? FOR UPDATE',
        [input.bedId]
      );
      if (!bRows[0]) throw new HttpError(404, 'Bed not found.');
      if (bRows[0].status !== 'Available') {
        throw new HttpError(
          409,
          `Bed ${bRows[0].bed_number} cannot be allocated (status: ${bRows[0].status}).`
        );
      }

      const tempCode = `TMP-${Date.now()}`;
      const [res] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO admissions (admission_code, patient_id, doctor_id, bed_id, department, admission_at, reason, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Admitted')`,
        [
          tempCode,
          input.patientId,
          input.doctorId,
          input.bedId,
          input.department?.trim() || dRows[0].department,
          input.admissionAt ? new Date(input.admissionAt) : new Date(),
          input.reason.trim(),
        ]
      );
      const code = `ADM-${new Date().getFullYear()}-${String(res.insertId).padStart(4, '0')}`;
      await conn.execute('UPDATE admissions SET admission_code = ? WHERE id = ?', [code, res.insertId]);
      await conn.execute("UPDATE wards_beds SET status = 'Occupied' WHERE id = ?", [input.bedId]);
      await this.logAudit(
        conn,
        actor,
        'PATIENT_ADMITTED',
        'Admission',
        res.insertId,
        `Admitted patient ${pRows[0].uhid} to bed ${bRows[0].bed_number}`
      );
      await conn.commit();
      const [created] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM admissions WHERE id = ?',
        [res.insertId]
      );
      return this.mapAdmission(created[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async transferAdmissionBed(
    admissionId: number,
    newBedId: number,
    actor: UserPublic
  ): Promise<Admission> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [aRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM admissions WHERE id = ? FOR UPDATE',
        [admissionId]
      );
      if (!aRows[0]) throw new HttpError(404, 'Admission not found.');
      if (aRows[0].status !== 'Admitted') {
        throw new HttpError(400, 'Cannot transfer bed for a discharged patient.');
      }
      const [newBed] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM wards_beds WHERE id = ? FOR UPDATE',
        [newBedId]
      );
      if (!newBed[0]) throw new HttpError(404, 'Target bed not found.');
      if (newBed[0].status !== 'Available') {
        throw new HttpError(409, `Target bed ${newBed[0].bed_number} is not available.`);
      }
      await conn.execute("UPDATE wards_beds SET status = 'Cleaning' WHERE id = ?", [aRows[0].bed_id]);
      await conn.execute("UPDATE wards_beds SET status = 'Occupied' WHERE id = ?", [newBedId]);
      await conn.execute('UPDATE admissions SET bed_id = ? WHERE id = ?', [newBedId, admissionId]);
      await this.logAudit(
        conn,
        actor,
        'BED_TRANSFERRED',
        'Admission',
        admissionId,
        `Transferred ${aRows[0].admission_code} to bed ${newBed[0].bed_number}`
      );
      await conn.commit();
      const [updated] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM admissions WHERE id = ?',
        [admissionId]
      );
      return this.mapAdmission(updated[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async listBills(filters?: { status?: string; patientId?: number; search?: string }) {
    const conds: string[] = [];
    const params: unknown[] = [];
    if (filters?.status && filters.status !== 'All') {
      conds.push('b.payment_status = ?');
      params.push(filters.status);
    }
    if (filters?.patientId) {
      conds.push('b.patient_id = ?');
      params.push(filters.patientId);
    }
    if (filters?.search?.trim()) {
      const like = `%${filters.search.trim()}%`;
      conds.push('(b.bill_number LIKE ? OR p.full_name LIKE ? OR p.uhid LIKE ?)');
      params.push(like, like, like);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      `SELECT b.* FROM bills b JOIN patients p ON p.id = b.patient_id ${where} ORDER BY b.id DESC`,
      params
    );
    return this.hydrateBills(rows);
  }

  async createBill(input: CreateBillInput) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const tempNum = `TMP-${Date.now()}`;
      const [res] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO bills (bill_number, patient_id, admission_id, appointment_id, discount_percent, tax_percent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          tempNum,
          input.patientId,
          input.admissionId ?? null,
          input.appointmentId ?? null,
          Math.min(100, Math.max(0, input.discountPercent ?? 0)),
          Math.min(50, Math.max(0, input.taxPercent ?? 5)),
        ]
      );
      const billNumber = `INV-${new Date().getFullYear()}-${String(res.insertId).padStart(4, '0')}`;
      await conn.execute('UPDATE bills SET bill_number = ? WHERE id = ?', [billNumber, res.insertId]);

      for (const item of input.items ?? []) {
        const qty = Math.max(1, Math.floor(item.quantity));
        const unitPrice = roundMoney(Math.max(0, item.unitPrice));
        await conn.execute(
          `INSERT INTO bill_items (bill_id, category, description, quantity, unit_price, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [res.insertId, item.category, item.description.trim(), qty, unitPrice, roundMoney(qty * unitPrice)]
        );
      }
      await this.recalcBillInConn(conn, res.insertId);
      await conn.commit();
      const [bRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ?',
        [res.insertId]
      );
      const hydrated = await this.hydrateBills(bRows);
      return hydrated[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async addBillItem(billId: number, input: AddBillItemInput) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const qty = Math.max(1, Math.floor(input.quantity));
      const unitPrice = roundMoney(input.unitPrice);
      if (unitPrice < 0) throw new HttpError(400, 'Unit price cannot be negative.');
      await conn.execute(
        `INSERT INTO bill_items (bill_id, category, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [billId, input.category, input.description.trim(), qty, unitPrice, roundMoney(qty * unitPrice)]
      );
      await this.recalcBillInConn(conn, billId);
      await conn.commit();
      const [bRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ?',
        [billId]
      );
      const hydrated = await this.hydrateBills(bRows);
      return hydrated[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async removeBillItem(billId: number, itemId: number) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.execute<mysql.ResultSetHeader>(
        'DELETE FROM bill_items WHERE id = ? AND bill_id = ?',
        [itemId, billId]
      );
      if (res.affectedRows === 0) throw new HttpError(404, 'Bill item not found.');
      await this.recalcBillInConn(conn, billId);
      await conn.commit();
      const [bRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ?',
        [billId]
      );
      const hydrated = await this.hydrateBills(bRows);
      return hydrated[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async updateBillRates(billId: number, discountPercent: number, taxPercent: number) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE bills SET discount_percent=?, tax_percent=? WHERE id=?', [
        Math.min(100, Math.max(0, roundMoney(discountPercent))),
        Math.min(50, Math.max(0, roundMoney(taxPercent))),
        billId,
      ]);
      await this.recalcBillInConn(conn, billId);
      await conn.commit();
      const [bRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ?',
        [billId]
      );
      const hydrated = await this.hydrateBills(bRows);
      return hydrated[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async recordPayment(billId: number, input: RecordPaymentInput, actor: UserPublic) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [bRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ? FOR UPDATE',
        [billId]
      );
      if (!bRows[0]) throw new HttpError(404, 'Bill not found.');
      const bill = this.mapBill(bRows[0]);
      const amount = roundMoney(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new HttpError(400, 'Payment amount must be greater than 0.');
      }
      if (amount > bill.balance + 0.01) {
        throw new HttpError(400, `Payment exceeds outstanding balance (${bill.balance.toFixed(2)}).`);
      }
      await conn.execute(
        `INSERT INTO payments (bill_id, amount, mode, reference, recorded_by_user_id)
         VALUES (?, ?, ?, ?, ?)`,
        [billId, Math.min(amount, bill.balance), input.mode, input.reference.trim() || `PAY-${Date.now()}`, actor.id]
      );
      await this.recalcBillInConn(conn, billId);
      await this.logAudit(
        conn,
        actor,
        'PAYMENT_RECORDED',
        'Bill',
        billId,
        `Recorded ${input.mode} payment of ${amount.toFixed(2)} for ${bill.billNumber}`
      );
      await conn.commit();
      const [updated] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM bills WHERE id = ?',
        [billId]
      );
      const hydrated = await this.hydrateBills(updated);
      return hydrated[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async listDischarges(): Promise<Discharge[]> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM discharges ORDER BY id DESC'
    );
    return rows.map((r) => this.mapDischarge(r));
  }

  async finalizeDischarge(input: FinalizeDischargeInput, actor: UserPublic): Promise<Discharge> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [aRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM admissions WHERE id = ? FOR UPDATE',
        [input.admissionId]
      );
      if (!aRows[0]) throw new HttpError(404, 'Admission record not found.');
      const admission = this.mapAdmission(aRows[0]);
      if (admission.status === 'Discharged') {
        throw new HttpError(409, 'This admission has already been discharged.');
      }

      const [billRows] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT * FROM bills WHERE admission_id = ? OR (admission_id IS NULL AND patient_id = ? AND balance > 0)`,
        [admission.id, admission.patientId]
      );
      const totalPending = roundMoney(
        billRows.reduce((s, r) => s + Number(r.balance ?? 0), 0)
      );
      const primaryBillId = billRows[0] ? Number(billRows[0].id) : null;

      let adminOverride = false;
      let overrideReason: string | null = null;
      let overrideByUserId: number | null = null;
      let overrideByName: string | null = null;

      if (totalPending > 0) {
        if (!input.adminOverride) {
          throw new HttpError(
            409,
            `Discharge blocked: Patient has an outstanding balance of INR ${totalPending.toFixed(
              2
            )}. Settle all dues or request an audited Admin override.`
          );
        }
        if (actor.role !== 'ADMIN') {
          throw new HttpError(403, 'Only an Admin user can authorize a discharge override.');
        }
        if (!input.overrideReason || input.overrideReason.trim().length < 5) {
          throw new HttpError(400, 'An audit reason (minimum 5 characters) is mandatory.');
        }
        adminOverride = true;
        overrideReason = input.overrideReason.trim();
        overrideByUserId = actor.id;
        overrideByName = actor.name;
      }

      const dischargeAt = input.dischargeAt ? new Date(input.dischargeAt) : new Date();
      const finalStatus = adminOverride ? 'Finalized (Admin Override)' : 'Finalized';
      const [ins] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO discharges (admission_id, patient_id, bill_id, discharge_at, final_diagnosis, summary, advice, follow_up_date, final_status, admin_override, override_reason, override_by_user_id, override_by_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          admission.id,
          admission.patientId,
          primaryBillId,
          dischargeAt,
          input.finalDiagnosis.trim(),
          input.summary.trim(),
          input.advice.trim(),
          input.followUpDate,
          finalStatus,
          adminOverride ? 1 : 0,
          overrideReason,
          overrideByUserId,
          overrideByName,
        ]
      );

      await conn.execute(
        "UPDATE admissions SET status = 'Discharged', discharged_at = ? WHERE id = ?",
        [dischargeAt, admission.id]
      );
      await conn.execute("UPDATE wards_beds SET status = 'Available' WHERE id = ?", [
        admission.bedId,
      ]);
      await this.logAudit(
        conn,
        actor,
        adminOverride ? 'DISCHARGE_ADMIN_OVERRIDE' : 'DISCHARGE_FINALIZED',
        'Discharge',
        ins.insertId,
        adminOverride
          ? `Admin override discharge for ${admission.admissionCode}. Reason: ${overrideReason}`
          : `Finalized discharge for ${admission.admissionCode}`
      );
      await conn.commit();
      const [dRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT * FROM discharges WHERE id = ?',
        [ins.insertId]
      );
      return this.mapDischarge(dRows[0]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async listAuditLogs(): Promise<AuditLog[]> {
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM audit_logs ORDER BY id DESC LIMIT 200'
    );
    return rows.map((r) => ({
      id: Number(r.id),
      actorUserId: Number(r.actor_user_id),
      actorName: String(r.actor_name),
      actorRole: r.actor_role as UserRole,
      action: String(r.action),
      entityType: String(r.entity_type),
      entityId: Number(r.entity_id),
      details: String(r.details),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }
}

export async function createHimsStore(): Promise<HimsStore> {
  const mysqlHost = process.env.MYSQL_HOST?.trim();
  const mysqlUser = process.env.MYSQL_USER?.trim();
  const mysqlDb = process.env.MYSQL_DATABASE?.trim();

  if (mysqlHost && mysqlUser && mysqlDb) {
    try {
      const mysqlStore = new MySqlHimsStore();
      await mysqlStore.init();
      console.log(`Connected to MySQL 8 database (${mysqlDb} @ ${mysqlHost})`);
      return mysqlStore;
    } catch (err) {
      console.warn(
        'MySQL connection unavailable in this runtime; falling back to local persistent store.',
        err instanceof Error ? err.message : ''
      );
    }
  }

  const localStore = new LocalJsonStore(path.resolve(process.cwd(), 'data', 'hims-store.json'));
  await localStore.init();
  return localStore;
}
