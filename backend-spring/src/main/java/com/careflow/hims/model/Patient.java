package com.careflow.hims.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "patients")
public class Patient {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, unique = true, length = 32)
  private String uhid;

  @Column(name = "full_name", nullable = false, length = 140)
  private String fullName;

  @Column(nullable = false)
  private LocalDate dob;

  @Column(nullable = false)
  private Integer age;

  @Column(nullable = false, length = 16)
  private String gender;

  @Column(nullable = false, length = 24)
  private String phone;

  @Column(nullable = false)
  private String address;

  @Column(name = "emergency_contact_name", nullable = false, length = 120)
  private String emergencyContactName;

  @Column(name = "emergency_contact_phone", nullable = false, length = 24)
  private String emergencyContactPhone;

  @Column(name = "blood_group", nullable = false, length = 12)
  private String bloodGroup = "Unknown";

  @Column(name = "created_at", nullable = false)
  private Instant createdAt = Instant.now();

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  public Long getId() { return id; }
  public String getUhid() { return uhid; }
  public void setUhid(String uhid) { this.uhid = uhid; }
  public String getFullName() { return fullName; }
  public void setFullName(String fullName) { this.fullName = fullName; }
  public LocalDate getDob() { return dob; }
  public void setDob(LocalDate dob) { this.dob = dob; }
  public Integer getAge() { return age; }
  public void setAge(Integer age) { this.age = age; }
  public String getGender() { return gender; }
  public void setGender(String gender) { this.gender = gender; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public String getAddress() { return address; }
  public void setAddress(String address) { this.address = address; }
  public String getEmergencyContactName() { return emergencyContactName; }
  public void setEmergencyContactName(String emergencyContactName) { this.emergencyContactName = emergencyContactName; }
  public String getEmergencyContactPhone() { return emergencyContactPhone; }
  public void setEmergencyContactPhone(String emergencyContactPhone) { this.emergencyContactPhone = emergencyContactPhone; }
  public String getBloodGroup() { return bloodGroup; }
  public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }
  public Instant getCreatedAt() { return createdAt; }
  public Instant getUpdatedAt() { return updatedAt; }
  public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
