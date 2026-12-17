package com.careflow.hims.repo;

import com.careflow.hims.model.Patient;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PatientRepository extends JpaRepository<Patient, Long> {
  List<Patient> findByFullNameContainingIgnoreCaseOrUhidContainingIgnoreCaseOrPhoneContaining(
      String name, String uhid, String phone);
}
