package com.personalaios.productivity;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface ProductivityTaskRepository extends JpaRepository<ProductivityTask, UUID> {
 List<ProductivityTask> findAllByUserIdOrderByCreatedAtDesc(UUID userId); Optional<ProductivityTask> findByIdAndUserId(UUID id, UUID userId);
}
interface ProductivitySimpleRepository extends JpaRepository<ProductivitySimpleItem, UUID> {
 List<ProductivitySimpleItem> findAllByUserIdAndKindOrderByCreatedAtDesc(UUID userId, String kind); Optional<ProductivitySimpleItem> findByIdAndUserId(UUID id, UUID userId);
}
