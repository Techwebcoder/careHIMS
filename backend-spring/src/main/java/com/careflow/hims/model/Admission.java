package com.careflow.hims.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "admissions")
public class Admission {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "admission_code", nullable = false, unique = true, length = 32)
  private String admissionCode;

  @Column(name = "patient_id", nullable = false)
  private Long patientId;

  @Column(name = "doctor_id", nullable = false)
  private Long doctorId;

  @Column(name = "bed_id", nullable = false)
  private Long bedId;

  @Column(nullable = false, length = 80)
  private String department;

  @Column(name = "admission_at", nullable = false)
  private Instant admissionAt = Instant.now();

  @Column(nullable = false)
  private String reason;

  @Column(nullable = false, length = 24)
  private String status = "Admitted";

  @Column(name = "discharged_at")
  private Instant dischargedAt;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getAdmissionCode() { return admissionCode; }
  public void setAdmissionCode(String admissionCode) { this.admissionCode = admissionCode; }
  public Long getPatientId() { return patientId; }
  public void setPatientId(Long patientId) { this.patientId = patientId; }
  public Long getDoctorId() { return doctorId; }
  public void setDoctorId(Long doctorId) { this.doctorId = doctorId; }
  public Long getBedId() { return bedId; }
  public void setBedId(Long bedId) { this.bedId = bedId; }
  public String getDepartment() { return department; }
  public void setDepartment(String department) { this.department = department; }
  public Instant getAdmissionAt() { return admissionAt; }
  public void setAdmissionAt(Instant admissionAt) { this.admissionAt = admissionAt; }
  public String getReason() { return reason; }
  public void setReason(String reason) { this.reason = reason; }
  public String getStatus() { return status; }
  public void setStatus(String status) { this.status = status; }
  public Instant getDischargedAt() { return dischargedAt; }
  public void setDischargedAt(Instant dischargedAt) { this.dischargedAt = dischargedAt; }
  public Instant getCreatedAt() { return createdAt; }
}
