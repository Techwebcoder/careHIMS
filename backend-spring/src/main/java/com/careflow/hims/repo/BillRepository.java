package com.careflow.hims.repo;

import com.careflow.hims.model.Bill;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillRepository extends JpaRepository<Bill, Long> {
  List<Bill> findByPatientIdOrderByIdDesc(Long patientId);
  List<Bill> findByAdmissionId(Long admissionId);
}
