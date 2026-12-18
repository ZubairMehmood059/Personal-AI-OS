package com.personalaios.productivity;
import jakarta.validation.constraints.*; import java.util.List;
public class ProductivityDtos {
 public record TaskRequest(@NotBlank String title, @NotBlank String dueLabel, @NotBlank String time, @NotBlank String priority, boolean completed, String courseCode) {}
 public record TaskResponse(String id,String title,String dueLabel,String time,String priority,boolean completed,String courseCode) {}
 public record SimpleRequest(@NotBlank String title, String meta) {}
 public record SimpleResponse(String id,String title,String meta) {}
 public record Snapshot(List<TaskResponse> tasks, List<SimpleResponse> reminders, List<SimpleResponse> routines, List<SimpleResponse> notes, List<SimpleResponse> goals) {}
}
