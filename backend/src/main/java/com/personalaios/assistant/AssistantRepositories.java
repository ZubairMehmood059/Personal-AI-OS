package com.personalaios.assistant;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface AssistantThreadRepository extends JpaRepository<AssistantThreadEntity,UUID>{ List<AssistantThreadEntity> findAllByUserIdOrderByUpdatedAtDesc(UUID userId); Optional<AssistantThreadEntity> findByIdAndUserId(UUID id,UUID userId); }
interface AssistantMessageRepository extends JpaRepository<AssistantMessageEntity,UUID>{ List<AssistantMessageEntity> findAllByThreadIdAndUserIdOrderByCreatedAtAsc(UUID threadId,UUID userId); }
