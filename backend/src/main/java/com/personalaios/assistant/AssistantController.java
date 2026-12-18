package com.personalaios.assistant;
import com.personalaios.assistant.AssistantDtos.*; import com.personalaios.auth.CurrentUser; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.*; 
@RestController @RequestMapping("/api/v1/assistant")
public class AssistantController {
 private final AssistantService service; public AssistantController(AssistantService service){this.service=service;}
 @GetMapping("/threads") public List<ThreadResponse> list(@AuthenticationPrincipal CurrentUser u){ return service.listThreads(u.id()); }
 @PostMapping("/threads") @ResponseStatus(HttpStatus.CREATED) public ThreadResponse create(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody ThreadRequest r){ return service.createThread(u.id(),r); }
 @GetMapping("/threads/{id}") public ThreadDetailResponse get(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ return service.getThread(u.id(),id); }
 @DeleteMapping("/threads/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteThread(u.id(),id); }
 @PostMapping("/threads/{id}/messages") public SendMessageResponse send(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SendMessageRequest r){ return service.sendMessage(u.id(),id,r); }
}
