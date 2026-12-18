package com.personalaios.career;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface CareerGoalRepository extends JpaRepository<CareerGoalEntity,UUID>{ List<CareerGoalEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<CareerGoalEntity> findByIdAndUserId(UUID id,UUID userId); }
interface CareerSkillRepository extends JpaRepository<CareerSkillEntity,UUID>{ List<CareerSkillEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<CareerSkillEntity> findByIdAndUserId(UUID id,UUID userId); }
interface CareerMilestoneRepository extends JpaRepository<CareerMilestoneEntity,UUID>{ List<CareerMilestoneEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<CareerMilestoneEntity> findByIdAndUserId(UUID id,UUID userId); }
interface CareerProjectRepository extends JpaRepository<CareerProjectEntity,UUID>{ List<CareerProjectEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<CareerProjectEntity> findByIdAndUserId(UUID id,UUID userId); }
interface CareerApplicationRepository extends JpaRepository<CareerApplicationEntity,UUID>{ List<CareerApplicationEntity> findAllByUserIdOrderByCreatedAtDesc(UUID userId); Optional<CareerApplicationEntity> findByIdAndUserId(UUID id,UUID userId); }
