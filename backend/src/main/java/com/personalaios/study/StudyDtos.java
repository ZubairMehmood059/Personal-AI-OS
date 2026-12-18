package com.personalaios.study;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.util.List; import java.util.Map;
public class StudyDtos {
 public record CourseRequest(@NotBlank String code,@NotBlank String title,int credits,@NotBlank String grade,String professor,String schedule,String room) {}
 public record CourseResponse(String id,String code,String title,int credits,String grade,String professor,String schedule,String room) {}
 public record AssignmentRequest(@NotBlank String title,@NotBlank String courseCode,@NotBlank String dueLabel,String weight,@NotNull BigDecimal progress,String checklistJson) {}
 public record AssignmentResponse(String id,String title,String courseCode,String dueLabel,String weight,BigDecimal progress,String checklistJson) {}
 public record ExamRequest(@NotBlank String courseCode,@NotBlank String title,int daysAway,@NotBlank String dateLabel,String room,int readiness) {}
 public record ExamResponse(String id,String courseCode,String title,int daysAway,String dateLabel,String room,int readiness) {}
 public record BlockRequest(@NotBlank String title,@NotBlank String courseCode,@NotBlank String day,@NotBlank String time,int durationMin,@NotBlank String status) {}
 public record BlockResponse(String id,String title,String courseCode,String day,String time,int durationMin,String status) {}
 public record StudySnapshot(List<CourseResponse> courses,List<AssignmentResponse> assignments,List<ExamResponse> exams,List<BlockResponse> blocks) {}
}
