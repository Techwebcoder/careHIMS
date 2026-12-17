package com.careflow.hims.repo;

import com.careflow.hims.model.BillItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillItemRepository extends JpaRepository<BillItem, Long> {
  List<BillItem> findByBillIdOrderByIdAsc(Long billId);
}
