package com.careflow.hims.repo;

import com.careflow.hims.model.Payment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
  List<Payment> findByBillIdOrderByIdAsc(Long billId);
}
