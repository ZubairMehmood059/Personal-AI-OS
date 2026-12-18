package com.personalaios.activity;
import com.personalaios.activity.ActivityDtos.*; import com.personalaios.auth.CurrentUser; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.*;
@RestController @RequestMapping("/api/v1")
public class ActivityController {
 private final ActivityService service; public ActivityController(ActivityService service){this.service=service;}
 @GetMapping("/activity") public List<ActivityResponse> activity(@AuthenticationPrincipal CurrentUser u){ return service.list(u.id()); }
 @GetMapping("/notifications") public List<NotificationResponse> notifications(@AuthenticationPrincipal CurrentUser u){ return service.notifications(u.id()); }
 @PostMapping("/notifications") @ResponseStatus(HttpStatus.CREATED) public NotificationResponse createNotification(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody CreateNotificationRequest r){ return service.createNotification(u.id(),r); }
 @PatchMapping("/notifications/{id}/read") public NotificationResponse markRead(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@RequestBody MarkReadRequest r){ return service.markRead(u.id(),id,r.read()); }
 @DeleteMapping("/notifications/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void dismiss(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.dismiss(u.id(),id); }
}
