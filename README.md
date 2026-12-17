# CareFlow HIMS — Hospital Information Management System

A full-stack Hospital Information Management System (HIMS) MVP supporting the connected clinical and financial workflow:
**Patient Registration → OPD Appointment Booking → Doctor Consultation & Rx → IPD Admission & Bed Allocation → Itemised Billing & Payments → Audited Discharge & Bed Release**.

---

## Architecture & Tech Stack

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons (`/src`)
- **Database**: MySQL 8.0.42 (`/database/mysql_schema.sql` & `/database/mysql_seed.sql`)
- **Backend Options**:
  1. **Java Spring Boot 3.4 + JPA + Spring Security (`/backend-spring`)**: Production Java backend targeting your local MySQL 8.0.42 instance (`jdbc:mysql://localhost:3306/hims_db`).
  2. **Node.js + Express (`server.ts`)**: Dual-mode server used for live preview and local MySQL 8.0.42 (`mysql2`) execution. Automatically connects to MySQL when `MYSQL_HOST`, `MYSQL_USER`, and `MYSQL_DATABASE` are set, or falls back to persistent local disk storage when running in a container without MySQL.

---

## Reviewer Demo Credentials

All demo accounts share the default password `CareFlow@2026` (configurable via `HIMS_DEMO_PASSWORD`).

| Role | Email | Permissions |
| :--- | :--- | :--- |
| **ADMIN** | `admin@careflow.demo` | Full system access, staff & bed setup, **audited discharge override** |
| **RECEPTION** | `reception@careflow.demo` | Patient registration, OPD scheduling, IPD admissions & bed allocation |
| **DOCTOR** | `doctor@careflow.demo` | Assigned appointments, clinical consultations, prescriptions, discharge summary |
| **NURSE** | `nurse@careflow.demo` | Inpatient tracking, bed housekeeping (`Available` / `Cleaning` / `Maintenance`) |
| **BILLING** | `billing@careflow.demo` | Itemised billing, discount/tax calculation, payment collection |
| **LAB** | `lab@careflow.demo` | Patient directory & adding diagnostic lab charges to bills |

---

## Running Locally with Your Installed MySQL 8.0.42

### 1. Initialize MySQL 8.0.42 Database

```bash
mysql -u root -p < database/mysql_schema.sql
```

Create a dedicated database user (or use your local MySQL user):

```sql
CREATE USER IF NOT EXISTS 'hims_user'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON hims_db.* TO 'hims_user'@'localhost';
FLUSH PRIVILEGES;
```

### 2A. Run with Java Spring Boot Backend + React Frontend

```bash
cd backend-spring
export MYSQL_HOST=127.0.0.1
export MYSQL_PORT=3306
export MYSQL_DATABASE=hims_db
export MYSQL_USER=hims_user
export MYSQL_PASSWORD=YOUR_STRONG_PASSWORD
export JWT_SECRET=replace-with-32-character-random-secret-key
mvn spring-boot:run
```

In a second terminal, run the React + TypeScript frontend pointing at Spring Boot (`http://localhost:8080`):

```bash
npm install
VITE_API_BASE_URL=http://localhost:8080 npx vite --port 3000
```

### 2B. Or Run with Node.js + Express + MySQL 8.0.42

```bash
cp .env.example .env
# Edit .env with your MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE, JWT_SECRET
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## Key API Endpoints

| Method | Endpoint | Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT Bearer token |
| `GET` | `/api/dashboard` | Any authenticated | KPI summary + operational datasets |
| `GET` / `POST` | `/api/patients` | `ADMIN`, `RECEPTION` (write) | Search & register patients (auto-generates `UHID`) |
| `PUT` | `/api/patients/:id` | `ADMIN`, `RECEPTION` | Update patient record |
| `GET` | `/api/patients/:id/profile` | Any authenticated | Full patient appointment/admission/billing/discharge profile |
| `GET` / `POST` | `/api/doctors` | `ADMIN` (write) | Doctor roster, speciality & availability |
| `GET` / `POST` | `/api/appointments` | `ADMIN`, `RECEPTION` (write) | Book OPD slots (blocks duplicate doctor+date+slot with `409`) |
| `PATCH` | `/api/appointments/:id/status` | `ADMIN`, `RECEPTION`, `DOCTOR`, `NURSE` | Update `Booked`/`Confirmed`/`Checked-in`/`Completed`/`Cancelled` |
| `POST` | `/api/consultations` | `ADMIN`, `DOCTOR` | Save symptoms, diagnosis, notes, Rx & complete visit |
| `GET` / `POST` | `/api/beds` | `ADMIN` (write) | Manage wards, rooms, beds & daily rates |
| `PATCH` | `/api/beds/:id/status` | `ADMIN`, `NURSE`, `RECEPTION` | Toggle `Available` / `Cleaning` / `Maintenance` (blocks occupied) |
| `POST` | `/api/admissions` | `ADMIN`, `RECEPTION`, `DOCTOR` | Admit patient & atomically allocate `Available` bed (`409` if occupied) |
| `POST` | `/api/bills` | `ADMIN`, `BILLING`, `RECEPTION` | Create itemised invoice |
| `POST` | `/api/bills/:id/items` | `ADMIN`, `BILLING`, `RECEPTION`, `DOCTOR`, `NURSE`, `LAB` | Add charge line & recalculate subtotal, discount, tax, balance |
| `POST` | `/api/bills/:id/payments` | `ADMIN`, `BILLING`, `RECEPTION` | Record payment & update `Unpaid` / `Partially Paid` / `Paid` |
| `POST` | `/api/discharges` | `ADMIN`, `DOCTOR`, `RECEPTION` | Finalize discharge; blocks pending balance unless `ADMIN` provides audit reason; releases bed to `Available` |
| `GET` | `/api/audit-logs` | `ADMIN` | View clinical & financial audit trail |

---

## Assumptions & Notes

- Synthetic demo patient data only; never use real patient information.
- In the cloud preview environment where local `localhost:3306` MySQL is not directly reachable, `server.ts` seamlessly uses a persistent local store while preserving identical validation, RBAC, and transactional behavior. On your local machine with MySQL 8.0.42 running, both `server.ts` and `backend-spring` connect directly to `hims_db`.
