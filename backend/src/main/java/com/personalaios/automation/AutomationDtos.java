package com.personalaios.automation;
import jakarta.validation.constraints.*; import java.util.List;
public class AutomationDtos {
 public record WorkflowRequest(
         @NotBlank @Size(max = 200) String name,
         @NotBlank @Size(max = 300) String trigger,
         @Size(max = 300) String condition,
         @NotBlank @Size(max = 300) String action,
         boolean enabled,
         @Size(max = 20000) String permissionsJson) {}
 public record WorkflowResponse(String id,String name,String trigger,String condition,String action,boolean enabled,String permissionsJson,String lastRun) {}
 public record LogResponse(String id,String workflowName,String result,String detail,String time) {}
 public record AutomationSnapshot(List<WorkflowResponse> workflows,List<LogResponse> logs) {}
 public record RunRequest(@Size(max = 500) String note) {}
}
