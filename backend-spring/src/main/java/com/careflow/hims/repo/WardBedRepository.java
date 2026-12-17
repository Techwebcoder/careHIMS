package com.careflow.hims.repo;

import com.careflow.hims.model.WardBed;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WardBedRepository extends JpaRepository<WardBed, Long> {
  boolean existsByBedNumberIgnoreCase(String bedNumber);
  long countByStatus(String status);
}
