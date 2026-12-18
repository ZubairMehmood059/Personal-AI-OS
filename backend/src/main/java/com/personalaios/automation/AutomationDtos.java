package com.personalaios.automation;
import jakarta.validation.constraints.*; import java.util.List;
public class AutomationDtos {
 public record WorkflowRequest(@NotBlank String name,@NotBlank String trigger,String condition,@NotBlank String action,boolean enabled,String permissionsJson) {}
 public record WorkflowResponse(String id,String name,String trigger,String condition,String action,boolean enabled,String permissionsJson,String lastRun) {}
 public record LogResponse(String id,String workflowName,String result,String detail,String time) {}
 public record AutomationSnapshot(List<WorkflowResponse> workflows,List<LogResponse> logs) {}
 public record RunRequest(String note) {}
}
