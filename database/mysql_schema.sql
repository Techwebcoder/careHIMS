-- CareFlow HIMS — MySQL 8.0.42 Schema
-- Compatible with both Java Spring Boot (JPA/Hibernate) and Node.js (mysql2)

CREATE DATABASE IF NOT EXISTS hims_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hims_db;

CREATE TABLE IF NOT EXISTS doctors (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  department VARCHAR(80) NOT NULL,
  speciality VARCHAR(120) NOT NULL,
  qualification VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 500.00,
  availability_days VARCHAR(120) NOT NULL,
  availability_hours VARCHAR(120) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'RECEPTION', 'DOCTOR', 'NURSE', 'BILLING', 'LAB') NOT NULL,
  doctor_id BIGINT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patients (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  uhid VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(140) NOT NULL,
  dob DATE NOT NULL,
  age INT NOT NULL,
  gender ENUM('Male', 'Female', 'Other') NOT NULL,
  phone VARCHAR(24) NOT NULL,
  address VARCHAR(255) NOT NULL,
  emergency_contact_name VARCHAR(120) NOT NULL,
  emergency_contact_phone VARCHAR(24) NOT NULL,
  blood_group VARCHAR(12) NOT NULL DEFAULT 'Unknown',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_patients_name (full_name),
  INDEX idx_patients_phone (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_id BIGINT NOT NULL,
  doctor_id BIGINT NOT NULL,
  department VARCHAR(80) NOT NULL,
  appointment_date DATE NOT NULL,
  time_slot VARCHAR(16) NOT NULL,
  status ENUM('Booked', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Booked',
  reason VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_appt_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_appt_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  INDEX idx_appt_doctor_slot (doctor_id, appointment_date, time_slot),
  INDEX idx_appt_date (appointment_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS consultations (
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
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_consult_appt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  CONSTRAINT fk_consult_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_consult_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wards_beds (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ward_name VARCHAR(80) NOT NULL,
  room_number VARCHAR(32) NOT NULL,
  bed_number VARCHAR(32) NOT NULL UNIQUE,
  bed_type ENUM('General', 'Semi-Private', 'Private', 'ICU') NOT NULL,
  daily_rate DECIMAL(10, 2) NOT NULL,
  status ENUM('Available', 'Occupied', 'Cleaning', 'Maintenance') NOT NULL DEFAULT 'Available',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admissions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admission_code VARCHAR(32) NOT NULL UNIQUE,
  patient_id BIGINT NOT NULL,
  doctor_id BIGINT NOT NULL,
  bed_id BIGINT NOT NULL,
  department VARCHAR(80) NOT NULL,
  admission_at DATETIME NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('Admitted', 'Discharged') NOT NULL DEFAULT 'Admitted',
  discharged_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_adm_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_adm_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  CONSTRAINT fk_adm_bed FOREIGN KEY (bed_id) REFERENCES wards_beds(id) ON DELETE RESTRICT,
  INDEX idx_adm_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bills (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bill_number VARCHAR(32) NOT NULL UNIQUE,
  patient_id BIGINT NOT NULL,
  admission_id BIGINT NULL,
  appointment_id BIGINT NULL,
  subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  discount_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  tax_percent DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  grand_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('Unpaid', 'Partially Paid', 'Paid') NOT NULL DEFAULT 'Unpaid',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bill_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bill_admission FOREIGN KEY (admission_id) REFERENCES admissions(id) ON DELETE SET NULL,
  CONSTRAINT fk_bill_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bill_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bill_id BIGINT NOT NULL,
  category ENUM('Consultation', 'Room/Bed', 'Procedure', 'Lab', 'Pharmacy', 'Other') NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(10, 2) NOT NULL,
  line_total DECIMAL(12, 2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_billitem_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bill_id BIGINT NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  mode ENUM('Cash', 'Card', 'UPI', 'Bank Transfer', 'Insurance') NOT NULL,
  reference VARCHAR(120) NOT NULL,
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recorded_by_user_id BIGINT NOT NULL,
  CONSTRAINT fk_payment_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
  CONSTRAINT fk_payment_user FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS discharges (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admission_id BIGINT NOT NULL UNIQUE,
  patient_id BIGINT NOT NULL,
  bill_id BIGINT NULL,
  discharge_at DATETIME NOT NULL,
  final_diagnosis VARCHAR(255) NOT NULL,
  summary TEXT NOT NULL,
  advice TEXT NOT NULL,
  follow_up_date DATE NOT NULL,
  final_status ENUM('Finalized', 'Finalized (Admin Override)') NOT NULL,
  admin_override TINYINT(1) NOT NULL DEFAULT 0,
  override_reason VARCHAR(255) NULL,
  override_by_user_id BIGINT NULL,
  override_by_name VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_discharge_adm FOREIGN KEY (admission_id) REFERENCES admissions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_discharge_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  CONSTRAINT fk_discharge_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE SET NULL,
  CONSTRAINT fk_discharge_override_user FOREIGN KEY (override_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT NOT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(32) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id BIGINT NOT NULL,
  details TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
