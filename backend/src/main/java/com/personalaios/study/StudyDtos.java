package com.personalaios.study;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.util.List;
public class StudyDtos {
 public record CourseRequest(
         @NotBlank @Size(max = 40) String code,
         @NotBlank @Size(max = 240) String title,
         @Min(0) @Max(60) int credits,
         @NotBlank @Size(max = 20) String grade,
         @Size(max = 160) String professor,
         @Size(max = 160) String schedule,
         @Size(max = 120) String room) {}
 public record CourseResponse(String id,String code,String title,int credits,String grade,String professor,String schedule,String room) {}
 public record AssignmentRequest(
         @NotBlank @Size(max = 240) String title,
         @NotBlank @Size(max = 40) String courseCode,
         @NotBlank @Size(max = 60) String dueLabel,
         @Size(max = 40) String weight,
         @NotNull @DecimalMin("0.0") @DecimalMax("1.0") @Digits(integer = 1, fraction = 4) BigDecimal progress,
         @Size(max = 20000) String checklistJson) {}
 public record AssignmentResponse(String id,String title,String courseCode,String dueLabel,String weight,BigDecimal progress,String checklistJson) {}
 public record ExamRequest(
         @NotBlank @Size(max = 40) String courseCode,
         @NotBlank @Size(max = 240) String title,
         @Min(-3650) @Max(3650) int daysAway,
         @NotBlank @Size(max = 60) String dateLabel,
         @Size(max = 120) String room,
         @Min(0) @Max(100) int readiness) {}
 public record ExamResponse(String id,String courseCode,String title,int daysAway,String dateLabel,String room,int readiness) {}
 public record BlockRequest(
         @NotBlank @Size(max = 240) String title,
         @NotBlank @Size(max = 40) String courseCode,
         @NotBlank @Size(max = 60) String day,
         @NotBlank @Size(max = 60) String time,
         @Min(0) @Max(1440) int durationMin,
         @NotBlank @Size(max = 20) String status) {}
 public record BlockResponse(String id,String title,String courseCode,String day,String time,int durationMin,String status) {}
 public record StudySnapshot(List<CourseResponse> courses,List<AssignmentResponse> assignments,List<ExamResponse> exams,List<BlockResponse> blocks) {}
}
