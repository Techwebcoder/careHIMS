package com.careflow.hims.repo;

import com.careflow.hims.model.Discharge;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DischargeRepository extends JpaRepository<Discharge, Long> {
  List<Discharge> findByPatientIdOrderByIdDesc(Long patientId);
}
