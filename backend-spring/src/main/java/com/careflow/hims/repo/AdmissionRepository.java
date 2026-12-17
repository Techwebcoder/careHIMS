package com.careflow.hims.repo;

import com.careflow.hims.model.Admission;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdmissionRepository extends JpaRepository<Admission, Long> {
  boolean existsByPatientIdAndStatus(Long patientId, String status);
  boolean existsByBedIdAndStatus(Long bedId, String status);
  List<Admission> findByPatientIdOrderByIdDesc(Long patientId);
  List<Admission> findByStatusOrderByIdDesc(String status);
  long countByStatus(String status);
}
