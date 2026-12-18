package com.personalaios.study;
import com.personalaios.auth.CurrentUser; import com.personalaios.study.StudyDtos.*; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.UUID;
@RestController @RequestMapping("/api/v1/study")
public class StudyController {
 private final StudyService service; public StudyController(StudyService service){this.service=service;}
 @GetMapping public StudySnapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }
 @PostMapping("/courses") @ResponseStatus(HttpStatus.CREATED) public CourseResponse createCourse(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody CourseRequest r){ return service.createCourse(u.id(),r); }
 @PutMapping("/courses/{id}") public CourseResponse updateCourse(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody CourseRequest r){ return service.updateCourse(u.id(),id,r); }
 @DeleteMapping("/courses/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteCourse(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteCourse(u.id(),id); }
 @PostMapping("/assignments") @ResponseStatus(HttpStatus.CREATED) public AssignmentResponse createAssignment(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody AssignmentRequest r){ return service.createAssignment(u.id(),r); }
 @PutMapping("/assignments/{id}") public AssignmentResponse updateAssignment(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody AssignmentRequest r){ return service.updateAssignment(u.id(),id,r); }
 @DeleteMapping("/assignments/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteAssignment(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteAssignment(u.id(),id); }
 @PostMapping("/exams") @ResponseStatus(HttpStatus.CREATED) public ExamResponse createExam(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody ExamRequest r){ return service.createExam(u.id(),r); }
 @PutMapping("/exams/{id}") public ExamResponse updateExam(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody ExamRequest r){ return service.updateExam(u.id(),id,r); }
 @DeleteMapping("/exams/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteExam(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteExam(u.id(),id); }
 @PostMapping("/blocks") @ResponseStatus(HttpStatus.CREATED) public BlockResponse createBlock(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody BlockRequest r){ return service.createBlock(u.id(),r); }
 @PutMapping("/blocks/{id}") public BlockResponse updateBlock(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody BlockRequest r){ return service.updateBlock(u.id(),id,r); }
 @DeleteMapping("/blocks/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteBlock(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteBlock(u.id(),id); }
}
