package com.personalaios.automation;
import com.personalaios.auth.CurrentUser; import com.personalaios.automation.AutomationDtos.*; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.UUID;
@RestController @RequestMapping("/api/v1/automation")
public class AutomationController {
 private final AutomationService service; public AutomationController(AutomationService service){this.service=service;}
 @GetMapping public AutomationSnapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }
 @PostMapping("/workflows") @ResponseStatus(HttpStatus.CREATED) public WorkflowResponse create(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody WorkflowRequest r){ return service.create(u.id(),r); }
 @PutMapping("/workflows/{id}") public WorkflowResponse update(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody WorkflowRequest r){ return service.update(u.id(),id,r); }
 @DeleteMapping("/workflows/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.delete(u.id(),id); }
 @PostMapping("/workflows/{id}/run") public WorkflowResponse run(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ return service.run(u.id(),id); }
}
