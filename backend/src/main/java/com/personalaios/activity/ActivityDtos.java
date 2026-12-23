package com.personalaios.activity;
import jakarta.validation.constraints.*; import java.time.Instant;
public class ActivityDtos {
 public record ActivityResponse(String id,String moduleCode,String moduleLabel,String title,String detail,Instant createdAt) {}
 public record NotificationResponse(String id,String code,String title,String body,String moduleCode,String route,String timeLabel,boolean read,boolean dismissed) {}
 public record CreateNotificationRequest(
         @NotBlank @Size(max = 10) String code,
         @NotBlank @Size(max = 240) String title,
         @Size(max = 2000) String body,
         @NotBlank @Size(max = 10) String moduleCode,
         @Size(max = 240) String route,
         @Size(max = 80) String timeLabel) {}
 public record MarkReadRequest(boolean read) {}
}
