package com.personalaios.career;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.time.LocalDate; import java.util.List;
public class CareerDtos {
 public record GoalRequest(@NotBlank @Size(max = 240) String title, @Size(max = 240) String focus, @Size(max = 80) String horizon, @NotNull @DecimalMin("0.0") @DecimalMax("1.0") @Digits(integer = 1, fraction = 4) BigDecimal progress) {}
 public record GoalResponse(String id,String title,String focus,String horizon,BigDecimal progress) {}
 public record SkillRequest(@NotBlank @Size(max = 160) String name, @NotNull @DecimalMin("0.0") @DecimalMax("1.0") @Digits(integer = 1, fraction = 4) BigDecimal proficiency) {}
 public record SkillResponse(String id,String name,BigDecimal proficiency) {}
 public record MilestoneRequest(@NotBlank @Size(max = 240) String title, boolean done) {}
 public record MilestoneResponse(String id,String title,boolean done) {}
 public record ProjectRequest(@NotBlank @Size(max = 200) String name, @Size(max = 4000) String summary, @Size(max = 300) String stack) {}
 public record ProjectResponse(String id,String name,String summary,String stack) {}
 public record ApplicationRequest(@NotBlank @Size(max = 200) String role, @NotBlank @Size(max = 200) String company, @NotBlank @Size(max = 30) String status, @Size(max = 80) String updatedLabel, @Size(max = 1000) String nextStep, LocalDate activityDate) {}
 public record ApplicationResponse(String id,String role,String company,String status,String updatedLabel,String nextStep,LocalDate activityDate) {}
 public record CareerSnapshot(List<GoalResponse> goals,List<SkillResponse> skills,List<MilestoneResponse> milestones,List<ProjectResponse> projects,List<ApplicationResponse> applications) {}
}
