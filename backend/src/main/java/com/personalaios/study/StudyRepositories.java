package com.personalaios.study;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface StudyCourseRepository extends JpaRepository<StudyCourse,UUID>{ List<StudyCourse> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<StudyCourse> findByIdAndUserId(UUID id,UUID userId); }
interface StudyAssignmentRepository extends JpaRepository<StudyAssignment,UUID>{ List<StudyAssignment> findAllByUserIdOrderByCreatedAtDesc(UUID userId); Optional<StudyAssignment> findByIdAndUserId(UUID id,UUID userId); }
interface StudyExamRepository extends JpaRepository<StudyExam,UUID>{ List<StudyExam> findAllByUserIdOrderByDaysAwayAsc(UUID userId); Optional<StudyExam> findByIdAndUserId(UUID id,UUID userId); }
interface StudyBlockRepository extends JpaRepository<StudyBlock,UUID>{ List<StudyBlock> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<StudyBlock> findByIdAndUserId(UUID id,UUID userId); }
