package com.careflow.hims.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "doctors")
public class Doctor {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 120)
  private String name;

  @Column(nullable = false, length = 80)
  private String department;

  @Column(nullable = false, length = 120)
  private String speciality;

  @Column(nullable = false, length = 120)
  private String qualification;

  @Column(nullable = false, length = 24)
  private String phone;

  @Column(name = "consultation_fee", nullable = false, precision = 10, scale = 2)
  private BigDecimal consultationFee = BigDecimal.valueOf(500);

  @Column(name = "availability_days", nullable = false, length = 120)
  private String availabilityDays;

  @Column(name = "availability_hours", nullable = false, length = 120)
  private String availabilityHours;

  @Column(nullable = false)
  private Boolean active = true;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public String getName() { return name; }
  public void setName(String name) { this.name = name; }
  public String getDepartment() { return department; }
  public void setDepartment(String department) { this.department = department; }
  public String getSpeciality() { return speciality; }
  public void setSpeciality(String speciality) { this.speciality = speciality; }
  public String getQualification() { return qualification; }
  public void setQualification(String qualification) { this.qualification = qualification; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public BigDecimal getConsultationFee() { return consultationFee; }
  public void setConsultationFee(BigDecimal consultationFee) { this.consultationFee = consultationFee; }
  public String getAvailabilityDays() { return availabilityDays; }
  public void setAvailabilityDays(String availabilityDays) { this.availabilityDays = availabilityDays; }
  public String getAvailabilityHours() { return availabilityHours; }
  public void setAvailabilityHours(String availabilityHours) { this.availabilityHours = availabilityHours; }
  public Boolean getActive() { return active; }
  public void setActive(Boolean active) { this.active = active; }
  public Instant getCreatedAt() { return createdAt; }
}
