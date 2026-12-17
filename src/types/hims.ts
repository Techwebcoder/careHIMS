export type UserRole = 'ADMIN' | 'RECEPTION' | 'DOCTOR' | 'NURSE' | 'BILLING' | 'LAB';

export interface UserPublic {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  doctorId: number | null;
  active: boolean;
  createdAt: string;
}

export type Gender = 'Male' | 'Female' | 'Other';

export interface Patient {
  id: number;
  uhid: string;
  fullName: string;
  dob: string;
  age: number;
  gender: Gender;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup: string;
  createdAt: string;
  updatedAt: string;
}

export interface Doctor {
  id: number;
  name: string;
  department: string;
  speciality: string;
  qualification: string;
  phone: string;
  consultationFee: number;
  availabilityDays: string;
  availabilityHours: string;
  active: boolean;
  createdAt: string;
}

export type AppointmentStatus =
  | 'Booked'
  | 'Confirmed'
  | 'Checked-in'
  | 'Completed'
  | 'Cancelled';

export interface Appointment {
  id: number;
  patientId: number;
  doctorId: number;
  department: string;
  appointmentDate: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  status: AppointmentStatus;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Consultation {
  id: number;
  appointmentId: number;
  patientId: number;
  doctorId: number;
  symptoms: string;
  diagnosis: string;
  visitNotes: string;
  advice: string;
  prescriptions: PrescriptionItem[];
  createdAt: string;
  updatedAt: string;
}

export type BedStatus = 'Available' | 'Occupied' | 'Cleaning' | 'Maintenance';
export type BedType = 'General' | 'Semi-Private' | 'Private' | 'ICU';

export interface WardBed {
  id: number;
  wardName: string;
  roomNumber: string;
  bedNumber: string;
  bedType: BedType;
  dailyRate: number;
  status: BedStatus;
  updatedAt: string;
}

export type AdmissionStatus = 'Admitted' | 'Discharged';

export interface Admission {
  id: number;
  admissionCode: string;
  patientId: number;
  doctorId: number;
  bedId: number;
  department: string;
  admissionAt: string;
  reason: string;
  status: AdmissionStatus;
  dischargedAt: string | null;
  createdAt: string;
}

export type BillItemCategory =
  | 'Consultation'
  | 'Room/Bed'
  | 'Procedure'
  | 'Lab'
  | 'Pharmacy'
  | 'Other';

export interface BillItem {
  id: number;
  billId: number;
  category: BillItemCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  createdAt: string;
}

export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';

export interface Bill {
  id: number;
  billNumber: string;
  patientId: number;
  admissionId: number | null;
  appointmentId: number | null;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMode = 'Cash' | 'Card' | 'UPI' | 'Bank Transfer' | 'Insurance';

export interface Payment {
  id: number;
  billId: number;
  amount: number;
  mode: PaymentMode;
  reference: string;
  paidAt: string;
  recordedByUserId: number;
}

export interface Discharge {
  id: number;
  admissionId: number;
  patientId: number;
  billId: number | null;
  dischargeAt: string;
  finalDiagnosis: string;
  summary: string;
  advice: string;
  followUpDate: string;
  finalStatus: 'Finalized' | 'Finalized (Admin Override)';
  adminOverride: boolean;
  overrideReason: string | null;
  overrideByUserId: number | null;
  overrideByName: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorUserId: number;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: number;
  details: string;
  createdAt: string;
}

export interface DashboardSummary {
  totalPatients: number;
  todaysAppointments: number;
  occupiedBeds: number;
  availableBeds: number;
  totalBeds: number;
  activeAdmissions: number;
  pendingDues: number;
}

export interface PatientProfileData {
  patient: Patient;
  appointments: Appointment[];
  consultations: Consultation[];
  admissions: Admission[];
  bills: Array<Bill & { items: BillItem[]; payments: Payment[] }>;
  discharges: Discharge[];
}
