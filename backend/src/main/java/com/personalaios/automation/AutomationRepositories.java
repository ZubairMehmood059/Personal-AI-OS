package com.personalaios.automation;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface AutomationWorkflowRepository extends JpaRepository<AutomationWorkflowEntity,UUID>{ List<AutomationWorkflowEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<AutomationWorkflowEntity> findByIdAndUserId(UUID id,UUID userId); }
interface AutomationLogRepository extends JpaRepository<AutomationLogEntity,UUID>{ List<AutomationLogEntity> findAllByUserIdOrderByCreatedAtDesc(UUID userId); }
