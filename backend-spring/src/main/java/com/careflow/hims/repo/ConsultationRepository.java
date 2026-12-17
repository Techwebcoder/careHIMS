package com.careflow.hims.repo;

import com.careflow.hims.model.Consultation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsultationRepository extends JpaRepository<Consultation, Long> {
  Optional<Consultation> findByAppointmentId(Long appointmentId);
  List<Consultation> findByPatientIdOrderByIdDesc(Long patientId);
}
