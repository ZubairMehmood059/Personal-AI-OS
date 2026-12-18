package com.personalaios.productivity;
import com.personalaios.auth.CurrentUser; import com.personalaios.productivity.ProductivityDtos.*; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.UUID;
@RestController @RequestMapping("/api/v1/productivity")
public class ProductivityController {
 private final ProductivityService service; public ProductivityController(ProductivityService service){this.service=service;}
 @GetMapping public Snapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }
 @PostMapping("/tasks") @ResponseStatus(HttpStatus.CREATED) public TaskResponse createTask(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody TaskRequest r){ return service.createTask(u.id(),r); }
 @PutMapping("/tasks/{id}") public TaskResponse updateTask(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id, @Valid @RequestBody TaskRequest r){ return service.updateTask(u.id(),id,r); }
 @DeleteMapping("/tasks/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTask(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id){ service.deleteTask(u.id(),id); }
 private SimpleResponse createSimple(CurrentUser u,String kind,SimpleRequest r){ return service.createSimple(u.id(),kind,r); }
 @PostMapping("/reminders") @ResponseStatus(HttpStatus.CREATED) public SimpleResponse createReminder(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody SimpleRequest r){ return createSimple(u,"reminder",r); }
 @PutMapping("/reminders/{id}") public SimpleResponse updateReminder(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SimpleRequest r){ return service.updateSimple(u.id(),"reminder",id,r); }
 @DeleteMapping("/reminders/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteReminder(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteSimple(u.id(),"reminder",id); }
 @PostMapping("/routines") @ResponseStatus(HttpStatus.CREATED) public SimpleResponse createRoutine(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody SimpleRequest r){ return createSimple(u,"routine",r); }
 @PutMapping("/routines/{id}") public SimpleResponse updateRoutine(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SimpleRequest r){ return service.updateSimple(u.id(),"routine",id,r); }
 @DeleteMapping("/routines/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteRoutine(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteSimple(u.id(),"routine",id); }
 @PostMapping("/notes") @ResponseStatus(HttpStatus.CREATED) public SimpleResponse createNote(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody SimpleRequest r){ return createSimple(u,"note",r); }
 @PutMapping("/notes/{id}") public SimpleResponse updateNote(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SimpleRequest r){ return service.updateSimple(u.id(),"note",id,r); }
 @DeleteMapping("/notes/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteNote(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteSimple(u.id(),"note",id); }
 @PostMapping("/goals") @ResponseStatus(HttpStatus.CREATED) public SimpleResponse createGoal(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody SimpleRequest r){ return createSimple(u,"goal",r); }
 @PutMapping("/goals/{id}") public SimpleResponse updateGoal(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SimpleRequest r){ return service.updateSimple(u.id(),"goal",id,r); }
 @DeleteMapping("/goals/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteGoal(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteSimple(u.id(),"goal",id); }
}
