package com.personalaios.career;
import com.personalaios.auth.CurrentUser; import com.personalaios.career.CareerDtos.*; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.UUID;
@RestController @RequestMapping("/api/v1/career")
public class CareerController {
 private final CareerService service; public CareerController(CareerService service){this.service=service;}
 @GetMapping public CareerSnapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }
 @PostMapping("/goals") @ResponseStatus(HttpStatus.CREATED) public GoalResponse createGoal(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody GoalRequest r){ return service.createGoal(u.id(),r); }
 @PutMapping("/goals/{id}") public GoalResponse updateGoal(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody GoalRequest r){ return service.updateGoal(u.id(),id,r); }
 @DeleteMapping("/goals/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteGoal(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteGoal(u.id(),id); }
 @PostMapping("/skills") @ResponseStatus(HttpStatus.CREATED) public SkillResponse createSkill(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody SkillRequest r){ return service.createSkill(u.id(),r); }
 @PutMapping("/skills/{id}") public SkillResponse updateSkill(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SkillRequest r){ return service.updateSkill(u.id(),id,r); }
 @DeleteMapping("/skills/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteSkill(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteSkill(u.id(),id); }
 @PostMapping("/milestones") @ResponseStatus(HttpStatus.CREATED) public MilestoneResponse createMilestone(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody MilestoneRequest r){ return service.createMilestone(u.id(),r); }
 @PutMapping("/milestones/{id}") public MilestoneResponse updateMilestone(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody MilestoneRequest r){ return service.updateMilestone(u.id(),id,r); }
 @DeleteMapping("/milestones/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteMilestone(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteMilestone(u.id(),id); }
 @PostMapping("/projects") @ResponseStatus(HttpStatus.CREATED) public ProjectResponse createProject(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody ProjectRequest r){ return service.createProject(u.id(),r); }
 @PutMapping("/projects/{id}") public ProjectResponse updateProject(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody ProjectRequest r){ return service.updateProject(u.id(),id,r); }
 @DeleteMapping("/projects/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteProject(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteProject(u.id(),id); }
 @PostMapping("/applications") @ResponseStatus(HttpStatus.CREATED) public ApplicationResponse createApplication(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody ApplicationRequest r){ return service.createApplication(u.id(),r); }
 @PutMapping("/applications/{id}") public ApplicationResponse updateApplication(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody ApplicationRequest r){ return service.updateApplication(u.id(),id,r); }
 @DeleteMapping("/applications/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteApplication(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteApplication(u.id(),id); }
}
