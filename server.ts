import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import {
  requireAuth,
  requireRoles,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { createHimsStore, HttpError, type HimsStore } from './src/server/store.ts';
import type {
  AppointmentStatus,
  BedStatus,
  BedType,
  BillItemCategory,
  Gender,
  PaymentMode,
  UserPublic,
  UserRole,
} from './src/types/hims.ts';

dotenv.config();

const VALID_ROLES: UserRole[] = ['ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB'];
const VALID_GENDERS: Gender[] = ['Male', 'Female', 'Other'];
const VALID_APPT_STATUSES: AppointmentStatus[] = [
  'Booked',
  'Confirmed',
  'Checked-in',
  'Completed',
  'Cancelled',
];
const VALID_BED_STATUSES: BedStatus[] = ['Available', 'Occupied', 'Cleaning', 'Maintenance'];
const VALID_BED_TYPES: BedType[] = ['General', 'Semi-Private', 'Private', 'ICU'];
const VALID_BILL_CATEGORIES: BillItemCategory[] = [
  'Consultation',
  'Room/Bed',
  'Procedure',
  'Lab',
  'Pharmacy',
  'Other',
];
const VALID_PAYMENT_MODES: PaymentMode[] = [
  'Cash',
  'Card',
  'UPI',
  'Bank Transfer',
  'Insurance',
];

function parsePositiveInt(val: string | undefined, label: string): number {
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) {
    throw new HttpError(400, `Invalid ${label}.`);
  }
  return n;
}

function requireNonEmptyString(val: unknown, label: string): string {
  if (typeof val !== 'string' || !val.trim()) {
    throw new HttpError(400, `${label} is required.`);
  }
  return val.trim();
}

function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

async function resolveActor(req: AuthenticatedRequest, store: HimsStore): Promise<UserPublic> {
  if (!req.authUser) throw new HttpError(401, 'Authentication required.');
  const user = await store.findUserById(req.authUser.sub);
  if (!user || !user.active) {
    throw new HttpError(401, 'User account is inactive or no longer exists.');
  }
  return user;
}

async function startServer() {
  const store = await createHimsStore();
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  // Public health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', databaseMode: store.mode });
  });

  // Authentication endpoints
  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const email = requireNonEmptyString(req.body?.email, 'Email');
      const password = requireNonEmptyString(req.body?.password, 'Password');
      const user = await store.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        throw new HttpError(401, 'Invalid email or password.');
      }
      if (!user.active) {
        throw new HttpError(403, 'Account is deactivated. Contact an administrator.');
      }
      const { passwordHash: _omit, ...publicUser } = user;
      const token = signAuthToken(publicUser);
      res.json({ token, user: publicUser });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await resolveActor(req, store);
      res.json({ user });
    })
  );

  app.post('/api/auth/logout', requireAuth, (_req, res) => {
    res.json({ ok: true });
  });

  // Users (Admin only)
  app.get(
    '/api/users',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (_req, res) => {
      const users = await store.listUsers();
      res.json({ users });
    })
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (req, res) => {
      const name = requireNonEmptyString(req.body?.name, 'Name');
      const email = requireNonEmptyString(req.body?.email, 'Email');
      const password = requireNonEmptyString(req.body?.password, 'Password');
      if (password.length < 6) {
        throw new HttpError(400, 'Password must be at least 6 characters.');
      }
      const role = req.body?.role as UserRole;
      if (!VALID_ROLES.includes(role)) {
        throw new HttpError(400, 'Invalid user role.');
      }
      const doctorId =
        req.body?.doctorId !== undefined && req.body?.doctorId !== null && req.body?.doctorId !== ''
          ? Number(req.body.doctorId)
          : null;
      const user = await store.createUser({ name, email, password, role, doctorId });
      res.status(201).json({ user });
    })
  );

  app.patch(
    '/api/users/:id/status',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'user id');
      const active = Boolean(req.body?.active);
      const user = await store.toggleUserActive(id, active);
      res.json({ user });
    })
  );

  // Dashboard
  app.get(
    '/api/dashboard',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const [summary, appointments, admissions, bills, beds, patients, doctors] = await Promise.all([
        store.getDashboardSummary(),
        store.listAppointments(),
        store.listAdmissions('Admitted'),
        store.listBills(),
        store.listBeds(),
        store.listPatients(),
        store.listDoctors(),
      ]);
      res.json({
        summary,
        appointments,
        admissions,
        bills,
        beds,
        patients,
        doctors,
      });
    })
  );

  // Patients
  app.get(
    '/api/patients',
    requireAuth,
    asyncHandler(async (req, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const patients = await store.listPatients(search);
      res.json({ patients });
    })
  );

  app.post(
    '/api/patients',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const fullName = requireNonEmptyString(req.body?.fullName, 'Full name');
      const dob = requireNonEmptyString(req.body?.dob, 'Date of birth');
      const gender = req.body?.gender as Gender;
      if (!VALID_GENDERS.includes(gender)) {
        throw new HttpError(400, 'Gender must be Male, Female, or Other.');
      }
      const phone = requireNonEmptyString(req.body?.phone, 'Phone');
      const address = requireNonEmptyString(req.body?.address, 'Address');
      const emergencyContactName = requireNonEmptyString(
        req.body?.emergencyContactName,
        'Emergency contact name'
      );
      const emergencyContactPhone = requireNonEmptyString(
        req.body?.emergencyContactPhone,
        'Emergency contact phone'
      );
      const bloodGroup =
        typeof req.body?.bloodGroup === 'string' ? req.body.bloodGroup : 'Unknown';

      const patient = await store.createPatient({
        fullName,
        dob,
        gender,
        phone,
        address,
        emergencyContactName,
        emergencyContactPhone,
        bloodGroup,
      });
      res.status(201).json({ patient });
    })
  );

  app.put(
    '/api/patients/:id',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'patient id');
      if (req.body?.gender !== undefined && !VALID_GENDERS.includes(req.body.gender)) {
        throw new HttpError(400, 'Invalid gender value.');
      }
      const patient = await store.updatePatient(id, {
        fullName: req.body?.fullName,
        dob: req.body?.dob,
        gender: req.body?.gender,
        phone: req.body?.phone,
        address: req.body?.address,
        emergencyContactName: req.body?.emergencyContactName,
        emergencyContactPhone: req.body?.emergencyContactPhone,
        bloodGroup: req.body?.bloodGroup,
      });
      res.json({ patient });
    })
  );

  app.get(
    '/api/patients/:id/profile',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'patient id');
      const profile = await store.getPatientProfile(id);
      res.json(profile);
    })
  );

  // Doctors
  app.get(
    '/api/doctors',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const doctors = await store.listDoctors();
      res.json({ doctors });
    })
  );

  app.post(
    '/api/doctors',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (req, res) => {
      const name = requireNonEmptyString(req.body?.name, 'Doctor name');
      const department = requireNonEmptyString(req.body?.department, 'Department');
      const speciality = requireNonEmptyString(req.body?.speciality, 'Speciality');
      const qualification = requireNonEmptyString(req.body?.qualification, 'Qualification');
      const phone = requireNonEmptyString(req.body?.phone, 'Phone');
      const consultationFee = Number(req.body?.consultationFee ?? 500);
      if (!Number.isFinite(consultationFee) || consultationFee < 0) {
        throw new HttpError(400, 'Consultation fee must be a valid non-negative number.');
      }
      const availabilityDays = requireNonEmptyString(
        req.body?.availabilityDays,
        'Availability days'
      );
      const availabilityHours = requireNonEmptyString(
        req.body?.availabilityHours,
        'Availability hours'
      );
      const doctor = await store.createDoctor({
        name,
        department,
        speciality,
        qualification,
        phone,
        consultationFee,
        availabilityDays,
        availabilityHours,
        active: req.body?.active !== false,
      });
      res.status(201).json({ doctor });
    })
  );

  app.put(
    '/api/doctors/:id',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'doctor id');
      const doctor = await store.updateDoctor(id, req.body ?? {});
      res.json({ doctor });
    })
  );

  // Appointments
  app.get(
    '/api/appointments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const doctorId =
        typeof req.query.doctorId === 'string' && req.query.doctorId
          ? Number(req.query.doctorId)
          : undefined;
      const appointments = await store.listAppointments({ date, status, doctorId, search });
      res.json({ appointments });
    })
  );

  app.post(
    '/api/appointments',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const patientId = parsePositiveInt(String(req.body?.patientId ?? ''), 'patientId');
      const doctorId = parsePositiveInt(String(req.body?.doctorId ?? ''), 'doctorId');
      const appointmentDate = requireNonEmptyString(
        req.body?.appointmentDate,
        'Appointment date'
      );
      const timeSlot = requireNonEmptyString(req.body?.timeSlot, 'Time slot');
      const reason = requireNonEmptyString(req.body?.reason, 'Visit reason');
      const department =
        typeof req.body?.department === 'string' ? req.body.department : undefined;

      const appointment = await store.createAppointment({
        patientId,
        doctorId,
        department,
        appointmentDate,
        timeSlot,
        reason,
      });
      res.status(201).json({ appointment });
    })
  );

  app.patch(
    '/api/appointments/:id/status',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE'),
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'appointment id');
      const status = req.body?.status as AppointmentStatus;
      if (!VALID_APPT_STATUSES.includes(status)) {
        throw new HttpError(400, 'Invalid appointment status.');
      }
      const appointment = await store.updateAppointmentStatus(id, status);
      res.json({ appointment });
    })
  );

  // Consultations
  app.get(
    '/api/consultations',
    requireAuth,
    asyncHandler(async (req, res) => {
      const appointmentId =
        typeof req.query.appointmentId === 'string' && req.query.appointmentId
          ? Number(req.query.appointmentId)
          : undefined;
      const patientId =
        typeof req.query.patientId === 'string' && req.query.patientId
          ? Number(req.query.patientId)
          : undefined;
      const consultations = await store.listConsultations({ appointmentId, patientId });
      res.json({ consultations });
    })
  );

  app.post(
    '/api/consultations',
    requireAuth,
    requireRoles('ADMIN', 'DOCTOR'),
    asyncHandler(async (req, res) => {
      const actor = await resolveActor(req, store);
      const appointmentId = parsePositiveInt(
        String(req.body?.appointmentId ?? ''),
        'appointmentId'
      );
      const symptoms = requireNonEmptyString(req.body?.symptoms, 'Symptoms');
      const diagnosis = requireNonEmptyString(req.body?.diagnosis, 'Diagnosis');
      const visitNotes = requireNonEmptyString(req.body?.visitNotes, 'Visit notes');
      const advice = typeof req.body?.advice === 'string' ? req.body.advice : '';
      const prescriptions = Array.isArray(req.body?.prescriptions)
        ? req.body.prescriptions
        : [];
      const completeAppointment = req.body?.completeAppointment !== false;

      const consultation = await store.saveConsultation(
        {
          appointmentId,
          symptoms,
          diagnosis,
          visitNotes,
          advice,
          prescriptions,
          completeAppointment,
        },
        actor
      );
      res.status(201).json({ consultation });
    })
  );

  // Beds & Wards
  app.get(
    '/api/beds',
    requireAuth,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const wardName = typeof req.query.wardName === 'string' ? req.query.wardName : undefined;
      const beds = await store.listBeds({ status, wardName });
      res.json({ beds });
    })
  );

  app.post(
    '/api/beds',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (req, res) => {
      const wardName = requireNonEmptyString(req.body?.wardName, 'Ward name');
      const roomNumber = requireNonEmptyString(req.body?.roomNumber, 'Room number');
      const bedNumber = requireNonEmptyString(req.body?.bedNumber, 'Bed number');
      const bedType = req.body?.bedType as BedType;
      if (!VALID_BED_TYPES.includes(bedType)) {
        throw new HttpError(400, 'Invalid bed type.');
      }
      const dailyRate = Number(req.body?.dailyRate);
      if (!Number.isFinite(dailyRate) || dailyRate < 0) {
        throw new HttpError(400, 'Daily rate must be a valid non-negative number.');
      }
      const bed = await store.createBed({ wardName, roomNumber, bedNumber, bedType, dailyRate });
      res.status(201).json({ bed });
    })
  );

  app.patch(
    '/api/beds/:id/status',
    requireAuth,
    requireRoles('ADMIN', 'NURSE', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const id = parsePositiveInt(req.params.id, 'bed id');
      const status = req.body?.status as BedStatus;
      if (!VALID_BED_STATUSES.includes(status)) {
        throw new HttpError(400, 'Invalid bed status.');
      }
      const bed = await store.updateBedStatus(id, status);
      res.json({ bed });
    })
  );

  // Admissions
  app.get(
    '/api/admissions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const admissions = await store.listAdmissions(status);
      res.json({ admissions });
    })
  );

  app.post(
    '/api/admissions',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION', 'DOCTOR'),
    asyncHandler(async (req, res) => {
      const actor = await resolveActor(req, store);
      const patientId = parsePositiveInt(String(req.body?.patientId ?? ''), 'patientId');
      const doctorId = parsePositiveInt(String(req.body?.doctorId ?? ''), 'doctorId');
      const bedId = parsePositiveInt(String(req.body?.bedId ?? ''), 'bedId');
      const reason = requireNonEmptyString(req.body?.reason, 'Reason for admission');
      const department =
        typeof req.body?.department === 'string' ? req.body.department : undefined;
      const admissionAt =
        typeof req.body?.admissionAt === 'string' ? req.body.admissionAt : undefined;

      const admission = await store.createAdmission(
        { patientId, doctorId, bedId, department, admissionAt, reason },
        actor
      );
      res.status(201).json({ admission });
    })
  );

  app.patch(
    '/api/admissions/:id/bed',
    requireAuth,
    requireRoles('ADMIN', 'RECEPTION', 'NURSE'),
    asyncHandler(async (req, res) => {
      const actor = await resolveActor(req, store);
      const id = parsePositiveInt(req.params.id, 'admission id');
      const newBedId = parsePositiveInt(String(req.body?.bedId ?? ''), 'bedId');
      const admission = await store.transferAdmissionBed(id, newBedId, actor);
      res.json({ admission });
    })
  );

  // Billing & Payments
  app.get(
    '/api/bills',
    requireAuth,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const patientId =
        typeof req.query.patientId === 'string' && req.query.patientId
          ? Number(req.query.patientId)
          : undefined;
      const bills = await store.listBills({ status, patientId, search });
      res.json({ bills });
    })
  );

  app.post(
    '/api/bills',
    requireAuth,
    requireRoles('ADMIN', 'BILLING', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const patientId = parsePositiveInt(String(req.body?.patientId ?? ''), 'patientId');
      const admissionId = req.body?.admissionId ? Number(req.body.admissionId) : null;
      const appointmentId = req.body?.appointmentId ? Number(req.body.appointmentId) : null;
      const discountPercent = Number(req.body?.discountPercent ?? 0);
      const taxPercent = Number(req.body?.taxPercent ?? 5);
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      for (const item of rawItems) {
        if (!VALID_BILL_CATEGORIES.includes(item?.category)) {
          throw new HttpError(400, 'Invalid bill item category.');
        }
        requireNonEmptyString(item?.description, 'Item description');
      }
      const bill = await store.createBill({
        patientId,
        admissionId,
        appointmentId,
        discountPercent,
        taxPercent,
        items: rawItems,
      });
      res.status(201).json({ bill });
    })
  );

  app.post(
    '/api/bills/:id/items',
    requireAuth,
    requireRoles('ADMIN', 'BILLING', 'RECEPTION', 'DOCTOR', 'NURSE', 'LAB'),
    asyncHandler(async (req, res) => {
      const billId = parsePositiveInt(req.params.id, 'bill id');
      const category = req.body?.category as BillItemCategory;
      if (!VALID_BILL_CATEGORIES.includes(category)) {
        throw new HttpError(400, 'Invalid charge category.');
      }
      const description = requireNonEmptyString(req.body?.description, 'Charge description');
      const quantity = Number(req.body?.quantity ?? 1);
      const unitPrice = Number(req.body?.unitPrice);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new HttpError(400, 'Quantity must be at least 1.');
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new HttpError(400, 'Unit price must be a non-negative number.');
      }
      const bill = await store.addBillItem(billId, {
        category,
        description,
        quantity,
        unitPrice,
      });
      res.status(201).json({ bill });
    })
  );

  app.delete(
    '/api/bills/:id/items/:itemId',
    requireAuth,
    requireRoles('ADMIN', 'BILLING'),
    asyncHandler(async (req, res) => {
      const billId = parsePositiveInt(req.params.id, 'bill id');
      const itemId = parsePositiveInt(req.params.itemId, 'item id');
      const bill = await store.removeBillItem(billId, itemId);
      res.json({ bill });
    })
  );

  app.patch(
    '/api/bills/:id/rates',
    requireAuth,
    requireRoles('ADMIN', 'BILLING'),
    asyncHandler(async (req, res) => {
      const billId = parsePositiveInt(req.params.id, 'bill id');
      const discountPercent = Number(req.body?.discountPercent ?? 0);
      const taxPercent = Number(req.body?.taxPercent ?? 5);
      const bill = await store.updateBillRates(billId, discountPercent, taxPercent);
      res.json({ bill });
    })
  );

  app.post(
    '/api/bills/:id/payments',
    requireAuth,
    requireRoles('ADMIN', 'BILLING', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const actor = await resolveActor(req, store);
      const billId = parsePositiveInt(req.params.id, 'bill id');
      const amount = Number(req.body?.amount);
      const mode = req.body?.mode as PaymentMode;
      if (!VALID_PAYMENT_MODES.includes(mode)) {
        throw new HttpError(400, 'Invalid payment mode.');
      }
      const reference =
        typeof req.body?.reference === 'string' ? req.body.reference : '';
      const bill = await store.recordPayment(billId, { amount, mode, reference }, actor);
      res.status(201).json({ bill });
    })
  );

  // Discharges
  app.get(
    '/api/discharges',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const discharges = await store.listDischarges();
      res.json({ discharges });
    })
  );

  app.post(
    '/api/discharges',
    requireAuth,
    requireRoles('ADMIN', 'DOCTOR', 'RECEPTION'),
    asyncHandler(async (req, res) => {
      const actor = await resolveActor(req, store);
      const admissionId = parsePositiveInt(String(req.body?.admissionId ?? ''), 'admissionId');
      const finalDiagnosis = requireNonEmptyString(
        req.body?.finalDiagnosis,
        'Final diagnosis'
      );
      const summary = requireNonEmptyString(req.body?.summary, 'Discharge summary');
      const advice = requireNonEmptyString(req.body?.advice, 'Discharge advice');
      const followUpDate = requireNonEmptyString(req.body?.followUpDate, 'Follow-up date');
      const discharge = await store.finalizeDischarge(
        {
          admissionId,
          dischargeAt: typeof req.body?.dischargeAt === 'string' ? req.body.dischargeAt : undefined,
          finalDiagnosis,
          summary,
          advice,
          followUpDate,
          adminOverride: Boolean(req.body?.adminOverride),
          overrideReason:
            typeof req.body?.overrideReason === 'string' ? req.body.overrideReason : undefined,
        },
        actor
      );
      res.status(201).json({ discharge });
    })
  );

  // Audit logs (Admin only)
  app.get(
    '/api/audit-logs',
    requireAuth,
    requireRoles('ADMIN'),
    asyncHandler(async (_req, res) => {
      const logs = await store.listAuditLogs();
      res.json({ logs });
    })
  );

  // API 404 fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Consistent JSON error handler (never exposes stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CareFlow HIMS server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareFlow HIMS server:', err);
  process.exit(1);
});
