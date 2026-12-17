package com.careflow.hims.repo;

import com.careflow.hims.model.Appointment;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
  boolean existsByDoctorIdAndAppointmentDateAndTimeSlotAndStatusNot(
      Long doctorId, LocalDate appointmentDate, String timeSlot, String status);
  List<Appointment> findByPatientIdOrderByIdDesc(Long patientId);
  long countByAppointmentDateAndStatusNot(LocalDate date, String status);
}
