package com.careflow.hims.config;

import com.careflow.hims.model.*;
import com.careflow.hims.repo.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

  private final HimsUserRepository userRepo;
  private final DoctorRepository doctorRepo;
  private final PatientRepository patientRepo;
  private final WardBedRepository bedRepo;
  private final PasswordEncoder passwordEncoder;
  private final String demoPassword;

  public DataSeeder(
      HimsUserRepository userRepo,
      DoctorRepository doctorRepo,
      PatientRepository patientRepo,
      WardBedRepository bedRepo,
      PasswordEncoder passwordEncoder,
      @Value("${app.demo.password:CareFlow@2026}") String demoPassword) {
    this.userRepo = userRepo;
    this.doctorRepo = doctorRepo;
    this.patientRepo = patientRepo;
    this.bedRepo = bedRepo;
    this.passwordEncoder = passwordEncoder;
    this.demoPassword = demoPassword;
  }

  @Override
  public void run(String... args) {
    if (userRepo.count() > 0) return;

    Doctor d1 = new Doctor();
    d1.setName("Dr. Ananya Rao");
    d1.setDepartment("General Medicine");
    d1.setSpeciality("Internal Medicine");
    d1.setQualification("MBBS, MD (General Medicine)");
    d1.setPhone("+91-98100-11221");
    d1.setConsultationFee(BigDecimal.valueOf(600));
    d1.setAvailabilityDays("Mon - Sat");
    d1.setAvailabilityHours("09:00 AM - 04:00 PM");
    d1 = doctorRepo.save(d1);

    Doctor d2 = new Doctor();
    d2.setName("Dr. Vikram Mehta");
    d2.setDepartment("Cardiology");
    d2.setSpeciality("Interventional Cardiology");
    d2.setQualification("MBBS, MD, DM (Cardiology)");
    d2.setPhone("+91-98100-11222");
    d2.setConsultationFee(BigDecimal.valueOf(1200));
    d2.setAvailabilityDays("Mon - Fri");
    d2.setAvailabilityHours("10:00 AM - 05:00 PM");
    doctorRepo.save(d2);

    String encoded = passwordEncoder.encode(demoPassword);
    seedUser("Rajeshwari Menon", "admin@careflow.demo", encoded, "ADMIN", null);
    seedUser("Kavya Deshmukh", "reception@careflow.demo", encoded, "RECEPTION", null);
    seedUser("Dr. Ananya Rao", "doctor@careflow.demo", encoded, "DOCTOR", d1.getId());
    seedUser("Nurse Deepa Krishnan", "nurse@careflow.demo", encoded, "NURSE", null);
    seedUser("Arjun Sengupta", "billing@careflow.demo", encoded, "BILLING", null);
    seedUser("Nikhil Joshi", "lab@careflow.demo", encoded, "LAB", null);

    if (bedRepo.count() == 0) {
      seedBed("General Ward A", "GW-101", "GW-101-A", "General", 1500);
      seedBed("General Ward A", "GW-101", "GW-101-B", "General", 1500);
      seedBed("Semi-Private Wing", "SP-201", "SP-201-A", "Semi-Private", 3200);
      seedBed("Private Suite", "PV-301", "PV-301-A", "Private", 5500);
      seedBed("Intensive Care Unit", "ICU-01", "ICU-01-A", "ICU", 9500);
    }

    if (patientRepo.count() == 0) {
      Patient p = new Patient();
      p.setUhid("UHID-2026-0001");
      p.setFullName("Aarav Sharma");
      p.setDob(LocalDate.of(1988, 5, 14));
      p.setAge(38);
      p.setGender("Male");
      p.setPhone("+91-98450-10001");
      p.setAddress("42 Indiranagar 2nd Stage, Bengaluru");
      p.setEmergencyContactName("Neha Sharma");
      p.setEmergencyContactPhone("+91-98450-10002");
      p.setBloodGroup("B+");
      patientRepo.save(p);
    }
  }

  private void seedUser(String name, String email, String hash, String role, Long doctorId) {
    HimsUser u = new HimsUser();
    u.setName(name);
    u.setEmail(email);
    u.setPasswordHash(hash);
    u.setRole(role);
    u.setDoctorId(doctorId);
    u.setActive(true);
    userRepo.save(u);
  }

  private void seedBed(String ward, String room, String bedNo, String type, double rate) {
    WardBed b = new WardBed();
    b.setWardName(ward);
    b.setRoomNumber(room);
    b.setBedNumber(bedNo);
    b.setBedType(type);
    b.setDailyRate(BigDecimal.valueOf(rate));
    b.setStatus("Available");
    bedRepo.save(b);
  }
}
