package com.careflow.hims.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "wards_beds")
public class WardBed {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "ward_name", nullable = false, length = 80)
  private String wardName;

  @Column(name = "room_number", nullable = false, length = 32)
  private String roomNumber;

  @Column(name = "bed_number", nullable = false, unique = true, length = 32)
  private String bedNumber;

  @Column(name = "bed_type", nullable = false, length = 24)
  private String bedType;

  @Column(name = "daily_rate", nullable = false, precision = 10, scale = 2)
  private BigDecimal dailyRate;

  @Column(nullable = false, length = 24)
  private String status = "Available";

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt = Instant.now();

  public Long getId() { return id; }
  public String getWardName() { return wardName; }
  public void setWardName(String wardName) { this.wardName = wardName; }
  public String getRoomNumber() { return roomNumber; }
  public void setRoomNumber(String roomNumber) { this.roomNumber = roomNumber; }
  public String getBedNumber() { return bedNumber; }
  public void setBedNumber(String bedNumber) { this.bedNumber = bedNumber; }
  public String getBedType() { return bedType; }
  public void setBedType(String bedType) { this.bedType = bedType; }
  public BigDecimal getDailyRate() { return dailyRate; }
  public void setDailyRate(BigDecimal dailyRate) { this.dailyRate = dailyRate; }
  public String getStatus() { return status; }
  public void setStatus(String status) { this.status = status; }
  public Instant getUpdatedAt() { return updatedAt; }
  public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
