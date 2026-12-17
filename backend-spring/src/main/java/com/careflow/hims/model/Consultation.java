package com.careflow.hims.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "consultations")
public class Consultation {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "appointment_id", nullable = false, unique = true)
  private Long appointmentId;

  @Column(name = "patient_id", nullable = false)
  private Long patientId;

  @Column(name = "doctor_id", nullable = false)
  private Long doctorId;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String symptoms;

  @Column(nullable = false)
  private String diagnosis;

  @Column(name = "visit_notes", nullable = false, columnDefinition = "TEXT")
  private String visitNotes;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String advice;

  @Column(name = "prescriptions_json", nullable = false, columnDefinition = "JSON")
  private String prescriptionsJson = "[]";

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  public Long getId() { return id; }
  public Long getAppointmentId() { return appointmentId; }
  public void setAppointmentId(Long appointmentId) { this.appointmentId = appointmentId; }
  public Long getPatientId() { return patientId; }
  public void setPatientId(Long patientId) { this.patientId = patientId; }
  public Long getDoctorId() { return doctorId; }
  public void setDoctorId(Long doctorId) { this.doctorId = doctorId; }
  public String getSymptoms() { return symptoms; }
  public void setSymptoms(String symptoms) { this.symptoms = symptoms; }
  public String getDiagnosis() { return diagnosis; }
  public void setDiagnosis(String diagnosis) { this.diagnosis = diagnosis; }
  public String getVisitNotes() { return visitNotes; }
  public void setVisitNotes(String visitNotes) { this.visitNotes = visitNotes; }
  public String getAdvice() { return advice; }
  public void setAdvice(String advice) { this.advice = advice; }
  public String getPrescriptionsJson() { return prescriptionsJson; }
  public void setPrescriptionsJson(String prescriptionsJson) { this.prescriptionsJson = prescriptionsJson; }
  public Instant getCreatedAt() { return createdAt; }
  public Instant getUpdatedAt() { return updatedAt; }
  public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
