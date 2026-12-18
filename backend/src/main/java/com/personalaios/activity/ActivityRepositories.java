package com.personalaios.activity;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*; 
interface ActivityLogRepository extends JpaRepository<ActivityLogEntity,UUID>{ List<ActivityLogEntity> findAllByUserIdOrderByCreatedAtDesc(UUID userId); }
interface NotificationRepository extends JpaRepository<NotificationEntity,UUID>{ List<NotificationEntity> findAllByUserIdOrderByCreatedAtDesc(UUID userId); Optional<NotificationEntity> findByIdAndUserId(UUID id,UUID userId); }
