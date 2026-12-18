package com.personalaios.career;
import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.time.LocalDate; import java.util.List;
public class CareerDtos {
 public record GoalRequest(@NotBlank String title,String focus,String horizon,@NotNull BigDecimal progress) {}
 public record GoalResponse(String id,String title,String focus,String horizon,BigDecimal progress) {}
 public record SkillRequest(@NotBlank String name,@NotNull BigDecimal proficiency) {}
 public record SkillResponse(String id,String name,BigDecimal proficiency) {}
 public record MilestoneRequest(@NotBlank String title,boolean done) {}
 public record MilestoneResponse(String id,String title,boolean done) {}
 public record ProjectRequest(@NotBlank String name,String summary,String stack) {}
 public record ProjectResponse(String id,String name,String summary,String stack) {}
 public record ApplicationRequest(@NotBlank String role,@NotBlank String company,@NotBlank String status,String updatedLabel,String nextStep,LocalDate activityDate) {}
 public record ApplicationResponse(String id,String role,String company,String status,String updatedLabel,String nextStep,LocalDate activityDate) {}
 public record CareerSnapshot(List<GoalResponse> goals,List<SkillResponse> skills,List<MilestoneResponse> milestones,List<ProjectResponse> projects,List<ApplicationResponse> applications) {}
}
