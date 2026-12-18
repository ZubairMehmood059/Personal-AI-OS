package com.personalaios.activity;
import jakarta.validation.constraints.*; import java.util.List; import java.time.Instant;
public class ActivityDtos {
 public record ActivityResponse(String id,String moduleCode,String moduleLabel,String title,String detail,Instant createdAt) {}
 public record NotificationResponse(String id,String code,String title,String body,String moduleCode,String route,String timeLabel,boolean read,boolean dismissed) {}
 public record CreateNotificationRequest(@NotBlank String code,@NotBlank String title,String body,@NotBlank String moduleCode,String route,String timeLabel) {}
 public record MarkReadRequest(boolean read) {}
}
