package com.careflow.hims.repo;

import com.careflow.hims.model.HimsUser;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HimsUserRepository extends JpaRepository<HimsUser, Long> {
  Optional<HimsUser> findByEmailIgnoreCase(String email);
}
