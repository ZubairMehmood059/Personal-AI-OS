package com.personalaios.productivity;
import jakarta.validation.constraints.*; import java.util.List;
public class ProductivityDtos {
 public record TaskRequest(
         @NotBlank @Size(max = 240) String title,
         @NotBlank @Size(max = 60) String dueLabel,
         @NotBlank @Size(max = 60) String time,
         @NotBlank @Size(max = 20) @Pattern(regexp = "^(?i)(low|medium|high|urgent)$") String priority,
         boolean completed,
         @Size(max = 40) String courseCode) {}
 public record TaskResponse(String id,String title,String dueLabel,String time,String priority,boolean completed,String courseCode) {}
 public record SimpleRequest(@NotBlank @Size(max = 240) String title, @Size(max = 500) String meta) {}
 public record SimpleResponse(String id,String title,String meta) {}
 public record Snapshot(List<TaskResponse> tasks, List<SimpleResponse> reminders, List<SimpleResponse> routines, List<SimpleResponse> notes, List<SimpleResponse> goals) {}
}
