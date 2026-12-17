package com.careflow.hims.controller;

import com.careflow.hims.model.*;
import com.careflow.hims.repo.*;
import com.careflow.hims.security.JwtService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class HimsController {

  private final HimsUserRepository userRepo;
  private final PatientRepository patientRepo;
  private final DoctorRepository doctorRepo;
  private final AppointmentRepository apptRepo;
  private final ConsultationRepository consultRepo;
  private final WardBedRepository bedRepo;
  private final AdmissionRepository admRepo;
  private final BillRepository billRepo;
  private final BillItemRepository billItemRepo;
  private final PaymentRepository paymentRepo;
  private final DischargeRepository dischargeRepo;
  private final AuditLogRepository auditRepo;
  private final PasswordEncoder passwordEncoder;
  private final JwtService jwtService;
  private final ObjectMapper mapper;

  public HimsController(
      HimsUserRepository userRepo,
      PatientRepository patientRepo,
      DoctorRepository doctorRepo,
      AppointmentRepository apptRepo,
      ConsultationRepository consultRepo,
      WardBedRepository bedRepo,
      AdmissionRepository admRepo,
      BillRepository billRepo,
      BillItemRepository billItemRepo,
      PaymentRepository paymentRepo,
      DischargeRepository dischargeRepo,
      AuditLogRepository auditRepo,
      PasswordEncoder passwordEncoder,
      JwtService jwtService,
      ObjectMapper mapper) {
    this.userRepo = userRepo;
    this.patientRepo = patientRepo;
    this.doctorRepo = doctorRepo;
    this.apptRepo = apptRepo;
    this.consultRepo = consultRepo;
    this.bedRepo = bedRepo;
    this.admRepo = admRepo;
    this.billRepo = billRepo;
    this.billItemRepo = billItemRepo;
    this.paymentRepo = paymentRepo;
    this.dischargeRepo = dischargeRepo;
    this.auditRepo = auditRepo;
    this.passwordEncoder = passwordEncoder;
    this.jwtService = jwtService;
    this.mapper = mapper;
  }

  private HimsUser currentUser(Authentication auth) {
    Long id = Objects.requireNonNull(Long.valueOf(auth.getName()));
    HimsUser user = userRepo.findById(id)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid user session"));
    if (!Boolean.TRUE.equals(user.getActive())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User account is inactive");
    }
    return user;
  }

  private Map<String, Object> publicUser(HimsUser u) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", u.getId());
    m.put("name", u.getName());
    m.put("email", u.getEmail());
    m.put("role", u.getRole());
    m.put("doctorId", u.getDoctorId());
    m.put("active", u.getActive());
    m.put("createdAt", u.getCreatedAt());
    return m;
  }

  private Map<String, Object> mapConsultation(Consultation c) {
    List<Object> prescriptions = List.of();
    try {
      prescriptions = mapper.readValue(c.getPrescriptionsJson(), new TypeReference<List<Object>>() {});
    } catch (Exception ignored) {
      prescriptions = List.of();
    }
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", c.getId());
    m.put("appointmentId", c.getAppointmentId());
    m.put("patientId", c.getPatientId());
    m.put("doctorId", c.getDoctorId());
    m.put("symptoms", c.getSymptoms());
    m.put("diagnosis", c.getDiagnosis());
    m.put("visitNotes", c.getVisitNotes());
    m.put("advice", c.getAdvice());
    m.put("prescriptions", prescriptions);
    m.put("createdAt", c.getCreatedAt());
    m.put("updatedAt", c.getUpdatedAt());
    return m;
  }

  private void logAudit(HimsUser actor, String action, String entityType, Long entityId, String details) {
    AuditLog log = new AuditLog();
    log.setActorUserId(actor.getId());
    log.setActorName(actor.getName());
    log.setActorRole(actor.getRole());
    log.setAction(action);
    log.setEntityType(entityType);
    log.setEntityId(entityId);
    log.setDetails(details);
    auditRepo.save(log);
  }

  private BigDecimal sumBigDecimals(List<BigDecimal> values) {
    BigDecimal total = BigDecimal.ZERO;
    for (BigDecimal v : values) {
      if (v != null) {
        total = total.add(v);
      }
    }
    return total;
  }

  @GetMapping("/health")
  public Map<String, Object> health() {
    return Map.of("status", "ok", "databaseMode", "mysql-spring-boot");
  }

  @PostMapping("/auth/login")
  public Map<String, Object> login(@RequestBody Map<String, String> body) {
    String email = Optional.ofNullable(body.get("email")).orElse("").trim();
    String password = Optional.ofNullable(body.get("password")).orElse("");
    HimsUser user = userRepo.findByEmailIgnoreCase(email)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));
    if (!passwordEncoder.matches(password, user.getPasswordHash())) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
    }
    if (!Boolean.TRUE.equals(user.getActive())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account is deactivated.");
    }
    String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
    return Map.of("token", token, "user", publicUser(user));
  }

  @GetMapping("/auth/me")
  public Map<String, Object> me(Authentication auth) {
    return Map.of("user", publicUser(currentUser(auth)));
  }

  @PostMapping("/auth/logout")
  public Map<String, Object> logout() {
    return Map.of("ok", true);
  }

  @GetMapping("/users")
  @PreAuthorize("hasRole('ADMIN')")
  public Map<String, Object> listUsers() {
    List<Map<String, Object>> list = new ArrayList<>();
    for (HimsUser u : userRepo.findAll(Sort.by(Sort.Direction.ASC, "id"))) {
      list.add(publicUser(u));
    }
    return Map.of("users", list);
  }

  @PostMapping("/users")
  @PreAuthorize("hasRole('ADMIN')")
  public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
    String email = String.valueOf(body.get("email")).trim().toLowerCase();
    if (userRepo.findByEmailIgnoreCase(email).isPresent()) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "A user with this email already exists.");
    }
    HimsUser u = new HimsUser();
    u.setName(String.valueOf(body.get("name")).trim());
    u.setEmail(email);
    u.setPasswordHash(passwordEncoder.encode(String.valueOf(body.get("password"))));
    u.setRole(String.valueOf(body.get("role")));
    Object docIdVal = body.get("doctorId");
    if (docIdVal != null && !String.valueOf(docIdVal).isBlank()) {
      u.setDoctorId(Long.valueOf(String.valueOf(docIdVal)));
    }
    u.setActive(true);
    HimsUser saved = userRepo.save(u);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("user", publicUser(saved)));
  }

  @PatchMapping("/users/{id}/status")
  @PreAuthorize("hasRole('ADMIN')")
  public Map<String, Object> toggleUserStatus(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long userId = Objects.requireNonNull(id);
    HimsUser user = userRepo.findById(userId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
    user.setActive(Boolean.TRUE.equals(body.get("active")));
    return Map.of("user", publicUser(userRepo.save(user)));
  }

  @GetMapping("/dashboard")
  public Map<String, Object> dashboard() {
    List<Bill> bills = billRepo.findAll(Sort.by(Sort.Direction.DESC, "id"));
    List<BigDecimal> balances = new ArrayList<>();
    for (Bill b : bills) {
      if (b.getBalance() != null && b.getBalance().compareTo(BigDecimal.ZERO) > 0) {
        balances.add(b.getBalance());
      }
    }
    BigDecimal pendingDues = sumBigDecimals(balances);

    Map<String, Object> summary = new LinkedHashMap<>();
    summary.put("totalPatients", patientRepo.count());
    summary.put("todaysAppointments", apptRepo.countByAppointmentDateAndStatusNot(LocalDate.now(), "Cancelled"));
    summary.put("occupiedBeds", bedRepo.countByStatus("Occupied"));
    summary.put("availableBeds", bedRepo.countByStatus("Available"));
    summary.put("totalBeds", bedRepo.count());
    summary.put("activeAdmissions", admRepo.countByStatus("Admitted"));
    summary.put("pendingDues", pendingDues);

    List<Map<String, Object>> hydratedBills = new ArrayList<>();
    for (Bill b : bills) {
      hydratedBills.add(hydrateBill(b));
    }

    return Map.of(
        "summary", summary,
        "patients", patientRepo.findAll(Sort.by(Sort.Direction.DESC, "id")),
        "doctors", doctorRepo.findAll(Sort.by(Sort.Direction.ASC, "id")),
        "appointments", apptRepo.findAll(Sort.by(Sort.Direction.DESC, "id")),
        "beds", bedRepo.findAll(Sort.by(Sort.Direction.ASC, "id")),
        "admissions", admRepo.findByStatusOrderByIdDesc("Admitted"),
        "bills", hydratedBills
    );
  }

  @GetMapping("/patients")
  public Map<String, Object> listPatients(@RequestParam(required = false) String search) {
    List<Patient> list = (search == null || search.isBlank())
        ? patientRepo.findAll(Sort.by(Sort.Direction.DESC, "id"))
        : patientRepo.findByFullNameContainingIgnoreCaseOrUhidContainingIgnoreCaseOrPhoneContaining(search, search, search);
    return Map.of("patients", list);
  }

  @PostMapping("/patients")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION')")
  @Transactional
  public ResponseEntity<Map<String, Object>> createPatient(@RequestBody Map<String, Object> body) {
    Patient p = new Patient();
    p.setUhid("TMP-" + System.currentTimeMillis());
    p.setFullName(String.valueOf(body.get("fullName")).trim());
    LocalDate dob = LocalDate.parse(String.valueOf(body.get("dob")));
    p.setDob(dob);
    p.setAge(Math.max(0, Period.between(dob, LocalDate.now()).getYears()));
    p.setGender(String.valueOf(body.get("gender")));
    p.setPhone(String.valueOf(body.get("phone")).trim());
    p.setAddress(String.valueOf(body.get("address")).trim());
    p.setEmergencyContactName(String.valueOf(body.get("emergencyContactName")).trim());
    p.setEmergencyContactPhone(String.valueOf(body.get("emergencyContactPhone")).trim());
    p.setBloodGroup(String.valueOf(body.getOrDefault("bloodGroup", "Unknown")));
    p = patientRepo.save(p);
    p.setUhid(String.format("UHID-%d-%04d", LocalDate.now().getYear(), p.getId()));
    p = patientRepo.save(p);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("patient", p));
  }

  @PutMapping("/patients/{id}")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION')")
  public Map<String, Object> updatePatient(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long patientId = Objects.requireNonNull(id);
    Patient p = patientRepo.findById(patientId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found."));
    if (body.get("fullName") != null) p.setFullName(String.valueOf(body.get("fullName")).trim());
    if (body.get("dob") != null) {
      LocalDate dob = LocalDate.parse(String.valueOf(body.get("dob")));
      p.setDob(dob);
      p.setAge(Math.max(0, Period.between(dob, LocalDate.now()).getYears()));
    }
    if (body.get("gender") != null) p.setGender(String.valueOf(body.get("gender")));
    if (body.get("phone") != null) p.setPhone(String.valueOf(body.get("phone")).trim());
    if (body.get("address") != null) p.setAddress(String.valueOf(body.get("address")).trim());
    if (body.get("emergencyContactName") != null) {
      p.setEmergencyContactName(String.valueOf(body.get("emergencyContactName")).trim());
    }
    if (body.get("emergencyContactPhone") != null) {
      p.setEmergencyContactPhone(String.valueOf(body.get("emergencyContactPhone")).trim());
    }
    if (body.get("bloodGroup") != null) p.setBloodGroup(String.valueOf(body.get("bloodGroup")).trim());
    p.setUpdatedAt(Instant.now());
    return Map.of("patient", patientRepo.save(p));
  }

  @GetMapping("/patients/{id}/profile")
  public Map<String, Object> patientProfile(@PathVariable Long id) {
    Long patientId = Objects.requireNonNull(id);
    Patient p = patientRepo.findById(patientId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found."));
    List<Map<String, Object>> consults = new ArrayList<>();
    for (Consultation c : consultRepo.findByPatientIdOrderByIdDesc(patientId)) {
      consults.add(mapConsultation(c));
    }
    List<Map<String, Object>> bills = new ArrayList<>();
    for (Bill b : billRepo.findByPatientIdOrderByIdDesc(patientId)) {
      bills.add(hydrateBill(b));
    }
    return Map.of(
        "patient", p,
        "appointments", apptRepo.findByPatientIdOrderByIdDesc(patientId),
        "consultations", consults,
        "admissions", admRepo.findByPatientIdOrderByIdDesc(patientId),
        "bills", bills,
        "discharges", dischargeRepo.findByPatientIdOrderByIdDesc(patientId)
    );
  }

  @GetMapping("/doctors")
  public Map<String, Object> listDoctors() {
    return Map.of("doctors", doctorRepo.findAll(Sort.by(Sort.Direction.ASC, "id")));
  }

  @PostMapping("/doctors")
  @PreAuthorize("hasRole('ADMIN')")
  public ResponseEntity<Map<String, Object>> createDoctor(@RequestBody Map<String, Object> body) {
    Doctor d = new Doctor();
    d.setName(String.valueOf(body.get("name")).trim());
    d.setDepartment(String.valueOf(body.get("department")).trim());
    d.setSpeciality(String.valueOf(body.get("speciality")).trim());
    d.setQualification(String.valueOf(body.get("qualification")).trim());
    d.setPhone(String.valueOf(body.get("phone")).trim());
    d.setConsultationFee(new BigDecimal(String.valueOf(body.getOrDefault("consultationFee", "500"))));
    d.setAvailabilityDays(String.valueOf(body.get("availabilityDays")).trim());
    d.setAvailabilityHours(String.valueOf(body.get("availabilityHours")).trim());
    d.setActive(!Boolean.FALSE.equals(body.get("active")));
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("doctor", doctorRepo.save(d)));
  }

  @PutMapping("/doctors/{id}")
  @PreAuthorize("hasRole('ADMIN')")
  public Map<String, Object> updateDoctor(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long doctorId = Objects.requireNonNull(id);
    Doctor d = doctorRepo.findById(doctorId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found."));
    if (body.get("name") != null) d.setName(String.valueOf(body.get("name")).trim());
    if (body.get("department") != null) d.setDepartment(String.valueOf(body.get("department")).trim());
    if (body.get("speciality") != null) d.setSpeciality(String.valueOf(body.get("speciality")).trim());
    if (body.get("qualification") != null) d.setQualification(String.valueOf(body.get("qualification")).trim());
    if (body.get("phone") != null) d.setPhone(String.valueOf(body.get("phone")).trim());
    if (body.get("consultationFee") != null) {
      d.setConsultationFee(new BigDecimal(String.valueOf(body.get("consultationFee"))));
    }
    if (body.get("availabilityDays") != null) {
      d.setAvailabilityDays(String.valueOf(body.get("availabilityDays")).trim());
    }
    if (body.get("availabilityHours") != null) {
      d.setAvailabilityHours(String.valueOf(body.get("availabilityHours")).trim());
    }
    if (body.get("active") != null) d.setActive(Boolean.TRUE.equals(body.get("active")));
    return Map.of("doctor", doctorRepo.save(d));
  }

  @GetMapping("/appointments")
  public Map<String, Object> listAppointments() {
    return Map.of("appointments", apptRepo.findAll(Sort.by(Sort.Direction.DESC, "id")));
  }

  @PostMapping("/appointments")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION')")
  public ResponseEntity<Map<String, Object>> bookAppointment(@RequestBody Map<String, Object> body) {
    Long patientId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("patientId"))));
    Long doctorId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("doctorId"))));
    LocalDate date = LocalDate.parse(String.valueOf(body.get("appointmentDate")));
    String slot = String.valueOf(body.get("timeSlot")).trim();

    Doctor doc = doctorRepo.findById(doctorId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found."));
    if (apptRepo.existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(doctorId, date, slot, "Cancelled")) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Duplicate slot blocked for this doctor.");
    }

    Appointment appt = new Appointment();
    appt.setPatientId(patientId);
    appt.setDoctorId(doctorId);
    appt.setDepartment(String.valueOf(body.getOrDefault("department", doc.getDepartment())));
    appt.setAppointmentDate(date);
    appt.setTimeSlot(slot);
    appt.setStatus("Booked");
    appt.setReason(String.valueOf(body.get("reason")).trim());
    appt = apptRepo.save(appt);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("appointment", appt));
  }

  @PatchMapping("/appointments/{id}/status")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION','DOCTOR','NURSE')")
  public Map<String, Object> updateAppointmentStatus(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long apptId = Objects.requireNonNull(id);
    Appointment appt = apptRepo.findById(apptId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found."));
    appt.setStatus(String.valueOf(body.get("status")));
    appt.setUpdatedAt(Instant.now());
    return Map.of("appointment", apptRepo.save(appt));
  }

  @GetMapping("/consultations")
  public Map<String, Object> listConsultations() {
    List<Map<String, Object>> list = new ArrayList<>();
    for (Consultation c : consultRepo.findAll(Sort.by(Sort.Direction.DESC, "id"))) {
      list.add(mapConsultation(c));
    }
    return Map.of("consultations", list);
  }

  @PostMapping("/consultations")
  @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
  @Transactional
  public ResponseEntity<Map<String, Object>> saveConsultation(
      @RequestBody Map<String, Object> body, Authentication auth) throws Exception {
    HimsUser actor = currentUser(auth);
    Long apptId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("appointmentId"))));
    Appointment appt = apptRepo.findById(apptId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found."));

    Consultation c = consultRepo.findByAppointmentId(apptId).orElseGet(Consultation::new);
    c.setAppointmentId(apptId);
    c.setPatientId(appt.getPatientId());
    c.setDoctorId(appt.getDoctorId());
    c.setSymptoms(String.valueOf(body.get("symptoms")).trim());
    c.setDiagnosis(String.valueOf(body.get("diagnosis")).trim());
    c.setVisitNotes(String.valueOf(body.get("visitNotes")).trim());
    c.setAdvice(String.valueOf(body.getOrDefault("advice", "")).trim());
    c.setPrescriptionsJson(mapper.writeValueAsString(body.getOrDefault("prescriptions", List.of())));
    c.setUpdatedAt(Instant.now());
    c = consultRepo.save(c);

    if (!Boolean.FALSE.equals(body.get("completeAppointment"))) {
      appt.setStatus("Completed");
      appt.setUpdatedAt(Instant.now());
      apptRepo.save(appt);
    }
    logAudit(actor, "CONSULTATION_SAVED", "Consultation", c.getId(), "Consultation recorded for appointment #" + apptId);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("consultation", mapConsultation(c)));
  }

  @GetMapping("/beds")
  public Map<String, Object> listBeds() {
    return Map.of("beds", bedRepo.findAll(Sort.by(Sort.Direction.ASC, "id")));
  }

  @PostMapping("/beds")
  @PreAuthorize("hasRole('ADMIN')")
  public ResponseEntity<Map<String, Object>> createBed(@RequestBody Map<String, Object> body) {
    String bedNo = String.valueOf(body.get("bedNumber")).trim().toUpperCase();
    if (bedRepo.existsByBedNumberIgnoreCase(bedNo)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Bed " + bedNo + " already exists.");
    }
    WardBed bed = new WardBed();
    bed.setWardName(String.valueOf(body.get("wardName")).trim());
    bed.setRoomNumber(String.valueOf(body.get("roomNumber")).trim());
    bed.setBedNumber(bedNo);
    bed.setBedType(String.valueOf(body.get("bedType")));
    bed.setDailyRate(new BigDecimal(String.valueOf(body.get("dailyRate"))));
    bed.setStatus("Available");
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("bed", bedRepo.save(bed)));
  }

  @PatchMapping("/beds/{id}/status")
  @PreAuthorize("hasAnyRole('ADMIN','NURSE','RECEPTION')")
  public Map<String, Object> updateBedStatus(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long bedId = Objects.requireNonNull(id);
    WardBed bed = bedRepo.findById(bedId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bed not found."));
    String nextStatus = String.valueOf(body.get("status"));
    if (admRepo.existsByBedIdAndStatus(bedId, "Admitted") && !"Occupied".equals(nextStatus)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot change status of an occupied bed.");
    }
    if (!admRepo.existsByBedIdAndStatus(bedId, "Admitted") && "Occupied".equals(nextStatus)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Beds become Occupied via IPD admission.");
    }
    bed.setStatus(nextStatus);
    bed.setUpdatedAt(Instant.now());
    return Map.of("bed", bedRepo.save(bed));
  }

  @GetMapping("/admissions")
  public Map<String, Object> listAdmissions() {
    return Map.of("admissions", admRepo.findAll(Sort.by(Sort.Direction.DESC, "id")));
  }

  @PostMapping("/admissions")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION','DOCTOR')")
  @Transactional
  public ResponseEntity<Map<String, Object>> admitPatient(
      @RequestBody Map<String, Object> body, Authentication auth) {
    HimsUser actor = currentUser(auth);
    Long patientId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("patientId"))));
    Long doctorId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("doctorId"))));
    Long bedId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("bedId"))));

    if (admRepo.existsByPatientIdAndStatus(patientId, "Admitted")) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Patient already has an active admission.");
    }
    WardBed bed = bedRepo.findById(bedId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bed not found."));
    if (!"Available".equals(bed.getStatus())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Selected bed is not available.");
    }
    Doctor doc = doctorRepo.findById(doctorId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found."));

    Admission adm = new Admission();
    adm.setAdmissionCode("TMP-" + System.currentTimeMillis());
    adm.setPatientId(patientId);
    adm.setDoctorId(doctorId);
    adm.setBedId(bedId);
    adm.setDepartment(String.valueOf(body.getOrDefault("department", doc.getDepartment())));
    adm.setReason(String.valueOf(body.get("reason")).trim());
    adm = admRepo.save(adm);
    adm.setAdmissionCode(String.format("ADM-%d-%04d", LocalDate.now().getYear(), adm.getId()));
    adm = admRepo.save(adm);

    bed.setStatus("Occupied");
    bed.setUpdatedAt(Instant.now());
    bedRepo.save(bed);
    logAudit(actor, "PATIENT_ADMITTED", "Admission", adm.getId(), "Admitted to bed " + bed.getBedNumber());
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("admission", adm));
  }

  @PatchMapping("/admissions/{id}/bed")
  @PreAuthorize("hasAnyRole('ADMIN','RECEPTION','NURSE')")
  @Transactional
  public Map<String, Object> transferBed(
      @PathVariable Long id, @RequestBody Map<String, Object> body, Authentication auth) {
    HimsUser actor = currentUser(auth);
    Long admId = Objects.requireNonNull(id);
    Long newBedId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("bedId"))));
    Admission adm = admRepo.findById(admId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Admission not found."));
    if (!"Admitted".equals(adm.getStatus())) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot transfer bed for a discharged patient.");
    }
    WardBed newBed = bedRepo.findById(newBedId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Target bed not found."));
    if (!"Available".equals(newBed.getStatus())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Target bed is not available.");
    }
    Long oldBedId = Objects.requireNonNull(adm.getBedId());
    bedRepo.findById(oldBedId).ifPresent(oldBed -> {
      oldBed.setStatus("Cleaning");
      oldBed.setUpdatedAt(Instant.now());
      bedRepo.save(oldBed);
    });
    newBed.setStatus("Occupied");
    newBed.setUpdatedAt(Instant.now());
    bedRepo.save(newBed);
    adm.setBedId(newBedId);
    adm = admRepo.save(adm);
    logAudit(actor, "BED_TRANSFERRED", "Admission", adm.getId(), "Transferred to bed " + newBed.getBedNumber());
    return Map.of("admission", adm);
  }

  @GetMapping("/bills")
  public Map<String, Object> listBills() {
    List<Map<String, Object>> list = new ArrayList<>();
    for (Bill b : billRepo.findAll(Sort.by(Sort.Direction.DESC, "id"))) {
      list.add(hydrateBill(b));
    }
    return Map.of("bills", list);
  }

  @PostMapping("/bills")
  @PreAuthorize("hasAnyRole('ADMIN','BILLING','RECEPTION')")
  @Transactional
  public ResponseEntity<Map<String, Object>> createBill(@RequestBody Map<String, Object> body) {
    Long patientId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("patientId"))));
    Bill bill = new Bill();
    bill.setBillNumber("TMP-" + System.currentTimeMillis());
    bill.setPatientId(patientId);
    if (body.get("admissionId") != null && !String.valueOf(body.get("admissionId")).isBlank()) {
      bill.setAdmissionId(Long.valueOf(String.valueOf(body.get("admissionId"))));
    }
    if (body.get("appointmentId") != null && !String.valueOf(body.get("appointmentId")).isBlank()) {
      bill.setAppointmentId(Long.valueOf(String.valueOf(body.get("appointmentId"))));
    }
    bill.setDiscountPercent(new BigDecimal(String.valueOf(body.getOrDefault("discountPercent", "0"))));
    bill.setTaxPercent(new BigDecimal(String.valueOf(body.getOrDefault("taxPercent", "5"))));
    bill = billRepo.save(bill);
    bill.setBillNumber(String.format("INV-%d-%04d", LocalDate.now().getYear(), bill.getId()));
    bill = billRepo.save(bill);

    Object rawItems = body.get("items");
    if (rawItems instanceof List<?> itemList) {
      for (Object obj : itemList) {
        if (obj instanceof Map<?, ?> itemMap) {
          int qty = Math.max(1, Integer.parseInt(String.valueOf(itemMap.get("quantity"))));
          BigDecimal unitPrice = new BigDecimal(String.valueOf(itemMap.get("unitPrice")));
          BillItem item = new BillItem();
          item.setBillId(bill.getId());
          item.setCategory(String.valueOf(itemMap.get("category")));
          item.setDescription(String.valueOf(itemMap.get("description")).trim());
          item.setQuantity(qty);
          item.setUnitPrice(unitPrice);
          item.setLineTotal(unitPrice.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP));
          billItemRepo.save(item);
        }
      }
    }
    recalcBill(bill);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("bill", hydrateBill(bill)));
  }

  @PostMapping("/bills/{id}/items")
  @PreAuthorize("hasAnyRole('ADMIN','BILLING','RECEPTION','DOCTOR','NURSE','LAB')")
  @Transactional
  public ResponseEntity<Map<String, Object>> addBillItem(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long billId = Objects.requireNonNull(id);
    Bill bill = billRepo.findById(billId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found."));
    int qty = Math.max(1, Integer.parseInt(String.valueOf(body.getOrDefault("quantity", 1))));
    BigDecimal unitPrice = new BigDecimal(String.valueOf(body.get("unitPrice")));
    BillItem item = new BillItem();
    item.setBillId(billId);
    item.setCategory(String.valueOf(body.get("category")));
    item.setDescription(String.valueOf(body.get("description")).trim());
    item.setQuantity(qty);
    item.setUnitPrice(unitPrice);
    item.setLineTotal(unitPrice.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP));
    billItemRepo.save(item);
    recalcBill(bill);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("bill", hydrateBill(bill)));
  }

  @DeleteMapping("/bills/{id}/items/{itemId}")
  @PreAuthorize("hasAnyRole('ADMIN','BILLING')")
  @Transactional
  public Map<String, Object> removeBillItem(@PathVariable Long id, @PathVariable Long itemId) {
    Long billId = Objects.requireNonNull(id);
    Long lineId = Objects.requireNonNull(itemId);
    Bill bill = billRepo.findById(billId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found."));
    BillItem item = billItemRepo.findById(lineId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill item not found."));
    if (!billId.equals(item.getBillId())) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill item not found.");
    }
    billItemRepo.delete(item);
    recalcBill(bill);
    return Map.of("bill", hydrateBill(bill));
  }

  @PatchMapping("/bills/{id}/rates")
  @PreAuthorize("hasAnyRole('ADMIN','BILLING')")
  @Transactional
  public Map<String, Object> updateBillRates(
      @PathVariable Long id, @RequestBody Map<String, Object> body) {
    Long billId = Objects.requireNonNull(id);
    Bill bill = billRepo.findById(billId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found."));
    bill.setDiscountPercent(new BigDecimal(String.valueOf(body.getOrDefault("discountPercent", "0"))));
    bill.setTaxPercent(new BigDecimal(String.valueOf(body.getOrDefault("taxPercent", "5"))));
    recalcBill(bill);
    return Map.of("bill", hydrateBill(bill));
  }

  @PostMapping("/bills/{id}/payments")
  @PreAuthorize("hasAnyRole('ADMIN','BILLING','RECEPTION')")
  @Transactional
  public ResponseEntity<Map<String, Object>> recordPayment(
      @PathVariable Long id, @RequestBody Map<String, Object> body, Authentication auth) {
    HimsUser actor = currentUser(auth);
    Long billId = Objects.requireNonNull(id);
    Bill bill = billRepo.findById(billId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found."));
    BigDecimal amount = new BigDecimal(String.valueOf(body.get("amount")));
    if (amount.compareTo(BigDecimal.ZERO) <= 0 || amount.compareTo(bill.getBalance()) > 0) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment amount.");
    }
    Payment pay = new Payment();
    pay.setBillId(billId);
    pay.setAmount(amount);
    pay.setMode(String.valueOf(body.get("mode")));
    pay.setReference(String.valueOf(body.getOrDefault("reference", "PAY-" + System.currentTimeMillis())));
    pay.setRecordedByUserId(actor.getId());
    paymentRepo.save(pay);
    recalcBill(bill);
    logAudit(actor, "PAYMENT_RECORDED", "Bill", bill.getId(), "Recorded payment " + amount);
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("bill", hydrateBill(bill)));
  }

  @GetMapping("/discharges")
  public Map<String, Object> listDischarges() {
    return Map.of("discharges", dischargeRepo.findAll(Sort.by(Sort.Direction.DESC, "id")));
  }

  @PostMapping("/discharges")
  @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTION')")
  @Transactional
  public ResponseEntity<Map<String, Object>> finalizeDischarge(
      @RequestBody Map<String, Object> body, Authentication auth) {
    HimsUser actor = currentUser(auth);
    Long admissionId = Objects.requireNonNull(Long.valueOf(String.valueOf(body.get("admissionId"))));
    Admission adm = admRepo.findById(admissionId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Admission not found."));
    if ("Discharged".equals(adm.getStatus())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Admission already discharged.");
    }

    List<Bill> bills = billRepo.findByAdmissionId(admissionId);
    List<BigDecimal> balances = new ArrayList<>();
    for (Bill b : bills) {
      if (b.getBalance() != null) {
        balances.add(b.getBalance());
      }
    }
    BigDecimal pending = sumBigDecimals(balances);
    boolean override = Boolean.TRUE.equals(body.get("adminOverride"));
    Object rawReason = body.get("overrideReason");
    String overrideReason = rawReason != null ? String.valueOf(rawReason).trim() : "";

    if (pending.compareTo(BigDecimal.ZERO) > 0) {
      if (!override) {
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Discharge blocked: outstanding balance must be settled.");
      }
      if (!"ADMIN".equals(actor.getRole())) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only ADMIN can authorize discharge override.");
      }
      if (overrideReason.length() < 5) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mandatory audit reason required.");
      }
    }

    Discharge d = new Discharge();
    d.setAdmissionId(admissionId);
    d.setPatientId(adm.getPatientId());
    d.setBillId(bills.isEmpty() ? null : bills.get(0).getId());
    d.setFinalDiagnosis(String.valueOf(body.get("finalDiagnosis")).trim());
    d.setSummary(String.valueOf(body.get("summary")).trim());
    d.setAdvice(String.valueOf(body.get("advice")).trim());
    d.setFollowUpDate(LocalDate.parse(String.valueOf(body.get("followUpDate"))));
    d.setAdminOverride(override && pending.compareTo(BigDecimal.ZERO) > 0);
    d.setFinalStatus(Boolean.TRUE.equals(d.getAdminOverride()) ? "Finalized (Admin Override)" : "Finalized");
    if (Boolean.TRUE.equals(d.getAdminOverride())) {
      d.setOverrideReason(overrideReason);
      d.setOverrideByUserId(actor.getId());
      d.setOverrideByName(actor.getName());
    }
    d = dischargeRepo.save(d);

    adm.setStatus("Discharged");
    adm.setDischargedAt(Instant.now());
    admRepo.save(adm);

    Long bedId = Objects.requireNonNull(adm.getBedId());
    bedRepo.findById(bedId).ifPresent(bed -> {
      bed.setStatus("Available");
      bed.setUpdatedAt(Instant.now());
      bedRepo.save(bed);
    });

    logAudit(actor, Boolean.TRUE.equals(d.getAdminOverride()) ? "DISCHARGE_ADMIN_OVERRIDE" : "DISCHARGE_FINALIZED",
        "Discharge", d.getId(), "Discharged " + adm.getAdmissionCode());
    return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("discharge", d));
  }

  @GetMapping("/audit-logs")
  @PreAuthorize("hasRole('ADMIN')")
  public Map<String, Object> auditLogs() {
    return Map.of("logs", auditRepo.findTop200ByOrderByIdDesc());
  }

  private void recalcBill(Bill bill) {
    List<BillItem> items = billItemRepo.findByBillIdOrderByIdAsc(bill.getId());
    List<Payment> pays = paymentRepo.findByBillIdOrderByIdAsc(bill.getId());

    List<BigDecimal> lineTotals = new ArrayList<>();
    for (BillItem item : items) {
      if (item.getLineTotal() != null) lineTotals.add(item.getLineTotal());
    }
    List<BigDecimal> payTotals = new ArrayList<>();
    for (Payment pay : pays) {
      if (pay.getAmount() != null) payTotals.add(pay.getAmount());
    }

    BigDecimal subtotal = sumBigDecimals(lineTotals);
    BigDecimal discAmt = subtotal.multiply(bill.getDiscountPercent()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    BigDecimal taxable = subtotal.subtract(discAmt).max(BigDecimal.ZERO);
    BigDecimal taxAmt = taxable.multiply(bill.getTaxPercent()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    BigDecimal grand = taxable.add(taxAmt);
    BigDecimal paid = sumBigDecimals(payTotals);
    BigDecimal bal = grand.subtract(paid).max(BigDecimal.ZERO);

    bill.setSubtotal(subtotal);
    bill.setDiscountAmount(discAmt);
    bill.setTaxAmount(taxAmt);
    bill.setGrandTotal(grand);
    bill.setPaidAmount(paid);
    bill.setBalance(bal);
    bill.setPaymentStatus(
        grand.compareTo(BigDecimal.ZERO) > 0 && bal.compareTo(BigDecimal.ZERO) == 0 ? "Paid"
            : paid.compareTo(BigDecimal.ZERO) > 0 ? "Partially Paid" : "Unpaid");
    bill.setUpdatedAt(Instant.now());
    billRepo.save(bill);
  }

  private Map<String, Object> hydrateBill(Bill b) {
    Map<String, Object> map = new LinkedHashMap<>();
    map.put("id", b.getId());
    map.put("billNumber", b.getBillNumber());
    map.put("patientId", b.getPatientId());
    map.put("admissionId", b.getAdmissionId());
    map.put("appointmentId", b.getAppointmentId());
    map.put("subtotal", b.getSubtotal());
    map.put("discountPercent", b.getDiscountPercent());
    map.put("discountAmount", b.getDiscountAmount());
    map.put("taxPercent", b.getTaxPercent());
    map.put("taxAmount", b.getTaxAmount());
    map.put("grandTotal", b.getGrandTotal());
    map.put("paidAmount", b.getPaidAmount());
    map.put("balance", b.getBalance());
    map.put("paymentStatus", b.getPaymentStatus());
    map.put("createdAt", b.getCreatedAt());
    map.put("updatedAt", b.getUpdatedAt());
    map.put("items", billItemRepo.findByBillIdOrderByIdAsc(b.getId()));
    map.put("payments", paymentRepo.findByBillIdOrderByIdAsc(b.getId()));
    return map;
  }
}
