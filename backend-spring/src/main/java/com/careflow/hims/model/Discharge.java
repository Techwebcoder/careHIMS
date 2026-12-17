package com.careflow.hims.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "discharges")
public class Discharge {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "admission_id", nullable = false, unique = true)
  private Long admissionId;

  @Column(name = "patient_id", nullable = false)
  private Long patientId;

  @Column(name = "bill_id")
  private Long billId;

  @Column(name = "discharge_at", nullable = false)
  private Instant dischargeAt = Instant.now();

  @Column(name = "final_diagnosis", nullable = false)
  private String finalDiagnosis;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String summary;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String advice;

  @Column(name = "follow_up_date", nullable = false)
  private LocalDate followUpDate;

  @Column(name = "final_status", nullable = false, length = 40)
  private String finalStatus;

  @Column(name = "admin_override", nullable = false)
  private Boolean adminOverride = false;

  @Column(name = "override_reason")
  private String overrideReason;

  @Column(name = "override_by_user_id")
  private Long overrideByUserId;

  @Column(name = "override_by_name", length = 120)
  private String overrideByName;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getAdmissionId() { return admissionId; }
  public void setAdmissionId(Long admissionId) { this.admissionId = admissionId; }
  public Long getPatientId() { return patientId; }
  public void setPatientId(Long patientId) { this.patientId = patientId; }
  public Long getBillId() { return billId; }
  public void setBillId(Long billId) { this.billId = billId; }
  public Instant getDischargeAt() { return dischargeAt; }
  public void setDischargeAt(Instant dischargeAt) { this.dischargeAt = dischargeAt; }
  public String getFinalDiagnosis() { return finalDiagnosis; }
  public void setFinalDiagnosis(String finalDiagnosis) { this.finalDiagnosis = finalDiagnosis; }
  public String getSummary() { return summary; }
  public void setSummary(String summary) { this.summary = summary; }
  public String getAdvice() { return advice; }
  public void setAdvice(String advice) { this.advice = advice; }
  public LocalDate getFollowUpDate() { return followUpDate; }
  public void setFollowUpDate(LocalDate followUpDate) { this.followUpDate = followUpDate; }
  public String getFinalStatus() { return finalStatus; }
  public void setFinalStatus(String finalStatus) { this.finalStatus = finalStatus; }
  public Boolean getAdminOverride() { return adminOverride; }
  public void setAdminOverride(Boolean adminOverride) { this.adminOverride = adminOverride; }
  public String getOverrideReason() { return overrideReason; }
  public void setOverrideReason(String overrideReason) { this.overrideReason = overrideReason; }
  public Long getOverrideByUserId() { return overrideByUserId; }
  public void setOverrideByUserId(Long overrideByUserId) { this.overrideByUserId = overrideByUserId; }
  public String getOverrideByName() { return overrideByName; }
  public void setOverrideByName(String overrideByName) { this.overrideByName = overrideByName; }
  public Instant getCreatedAt() { return createdAt; }
}
