-- CareFlow HIMS — MySQL 8.0.42 Demo Seed Script (Non-sensitive demo data only)
-- Note: Both the Spring Boot DataSeeder and server.ts automatically seed accounts with
-- properly salted password hashes on first boot when the database is empty.
-- You can also load clinical reference data directly using this script.

USE hims_db;

INSERT INTO doctors (id, name, department, speciality, qualification, phone, consultation_fee, availability_days, availability_hours, active)
VALUES
  (1, 'Dr. Ananya Rao', 'General Medicine', 'Internal Medicine', 'MBBS, MD (General Medicine)', '+91-98100-11221', 600.00, 'Mon - Sat', '09:00 AM - 04:00 PM', 1),
  (2, 'Dr. Vikram Mehta', 'Cardiology', 'Interventional Cardiology', 'MBBS, MD, DM (Cardiology)', '+91-98100-11222', 1200.00, 'Mon - Fri', '10:00 AM - 05:00 PM', 1),
  (3, 'Dr. Priya Nair', 'Orthopedics', 'Joint & Trauma Care', 'MBBS, MS (Ortho)', '+91-98100-11223', 900.00, 'Tue - Sun', '09:30 AM - 03:30 PM', 1),
  (4, 'Dr. Rohan Kulkarni', 'Pediatrics', 'Neonatology & Pediatrics', 'MBBS, DCH, MD (Pediatrics)', '+91-98100-11224', 700.00, 'Mon - Sat', '08:30 AM - 02:30 PM', 1)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO wards_beds (id, ward_name, room_number, bed_number, bed_type, daily_rate, status)
VALUES
  (1, 'General Ward A', 'GW-101', 'GW-101-A', 'General', 1500.00, 'Available'),
  (2, 'General Ward A', 'GW-101', 'GW-101-B', 'General', 1500.00, 'Occupied'),
  (3, 'General Ward A', 'GW-102', 'GW-102-A', 'General', 1500.00, 'Cleaning'),
  (4, 'Semi-Private Wing', 'SP-201', 'SP-201-A', 'Semi-Private', 3200.00, 'Available'),
  (5, 'Semi-Private Wing', 'SP-202', 'SP-202-A', 'Semi-Private', 3200.00, 'Available'),
  (6, 'Private Suite', 'PV-301', 'PV-301-A', 'Private', 5500.00, 'Available'),
  (7, 'Private Suite', 'PV-302', 'PV-302-A', 'Private', 5500.00, 'Maintenance'),
  (8, 'Intensive Care Unit', 'ICU-01', 'ICU-01-A', 'ICU', 9500.00, 'Available'),
  (9, 'Intensive Care Unit', 'ICU-02', 'ICU-02-A', 'ICU', 9500.00, 'Available')
ON DUPLICATE KEY UPDATE ward_name = VALUES(ward_name);

INSERT INTO patients (id, uhid, full_name, dob, age, gender, phone, address, emergency_contact_name, emergency_contact_phone, blood_group)
VALUES
  (1, 'UHID-2026-0001', 'Aarav Sharma', '1988-05-14', 38, 'Male', '+91-98450-10001', '42 Indiranagar 2nd Stage, Bengaluru', 'Neha Sharma', '+91-98450-10002', 'B+'),
  (2, 'UHID-2026-0002', 'Meera Iyer', '1965-11-02', 61, 'Female', '+91-98450-20001', '18 Koramangala 4th Block, Bengaluru', 'Karthik Iyer', '+91-98450-20002', 'O+'),
  (3, 'UHID-2026-0003', 'Siddharth Verma', '1994-02-23', 32, 'Male', '+91-98450-30001', '905 Whitefield Main Rd, Bengaluru', 'Pooja Verma', '+91-98450-30002', 'A+')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);
