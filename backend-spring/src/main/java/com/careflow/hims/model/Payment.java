package com.careflow.hims.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payments")
public class Payment {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "bill_id", nullable = false)
  private Long billId;

  @Column(nullable = false, precision = 12, scale = 2)
  private BigDecimal amount;

  @Column(nullable = false, length = 32)
  private String mode;

  @Column(nullable = false, length = 120)
  private String reference;

  @Column(name = "paid_at", nullable = false)
  private Instant paidAt = Instant.now();

  @Column(name = "recorded_by_user_id", nullable = false)
  private Long recordedByUserId;

  public Long getId() { return id; }
  public Long getBillId() { return billId; }
  public void setBillId(Long billId) { this.billId = billId; }
  public BigDecimal getAmount() { return amount; }
  public void setAmount(BigDecimal amount) { this.amount = amount; }
  public String getMode() { return mode; }
  public void setMode(String mode) { this.mode = mode; }
  public String getReference() { return reference; }
  public void setReference(String reference) { this.reference = reference; }
  public Instant getPaidAt() { return paidAt; }
  public Long getRecordedByUserId() { return recordedByUserId; }
  public void setRecordedByUserId(Long recordedByUserId) { this.recordedByUserId = recordedByUserId; }
}
