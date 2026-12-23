package com.personalaios.assistant;
import com.personalaios.assistant.AssistantDtos.*;
import com.personalaios.auth.AuthThrottleService;
import com.personalaios.auth.CurrentUser;
import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController @RequestMapping("/api/v1/assistant")
public class AssistantController {
 private final AssistantService service;
 private final AuthThrottleService throttle;
 private final AppProperties props;
 public AssistantController(AssistantService service, AuthThrottleService throttle, AppProperties props) {
  this.service = service;
  this.throttle = throttle;
  this.props = props;
 }
 @GetMapping("/threads") public List<ThreadResponse> list(@AuthenticationPrincipal CurrentUser u){ return service.listThreads(u.id()); }
 @PostMapping("/threads") @ResponseStatus(HttpStatus.CREATED) public ThreadResponse create(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody ThreadRequest r){ return service.createThread(u.id(),r); }
 @GetMapping("/threads/{id}") public ThreadDetailResponse get(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ return service.getThread(u.id(),id); }
 @DeleteMapping("/threads/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteThread(u.id(),id); }
 @PostMapping("/threads/{id}/messages") public SendMessageResponse send(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody SendMessageRequest r){
  if (props.authRateLimitEnabled()) {
   var d = throttle.check("assistant-send-user", u.id().toString(), 30, Math.max(60, props.authRateLimitWindowSeconds()));
   if (!d.allowed()) {
    ApiException ex = new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Too many requests. Please try again later.");
    ex.setRetryAfterSeconds(d.retryAfterSeconds());
    throw ex;
   }
  }
  return service.sendMessage(u.id(),id,r);
 }
}
