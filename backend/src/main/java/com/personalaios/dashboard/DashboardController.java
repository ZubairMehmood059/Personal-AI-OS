package com.personalaios.dashboard;
import com.personalaios.auth.CurrentUser; import com.personalaios.finance.*; import com.personalaios.productivity.*; import com.personalaios.study.*; import com.personalaios.workspace.*; import com.personalaios.automation.*; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.*;
@RestController @RequestMapping("/api/v1")
public class DashboardController {
 private final FinanceService finance; private final ProductivityService productivity; private final StudyService study; private final WorkspaceService workspace; private final AutomationService automation;
 public DashboardController(FinanceService finance, ProductivityService productivity, StudyService study, WorkspaceService workspace, AutomationService automation){this.finance=finance; this.productivity=productivity; this.study=study; this.workspace=workspace; this.automation=automation;}
 @GetMapping("/dashboard/summary")
 public Map<String,Object> summary(@AuthenticationPrincipal CurrentUser u){
  var fin = finance.snapshot(u.id()); var prod = productivity.snapshot(u.id()); var st = study.snapshot(u.id()); var ws = workspace.snapshot(u.id()); var au = automation.snapshot(u.id());
  long tasksOpen = prod.tasks().stream().filter(t->!t.completed()).count();
  long tasksDone = prod.tasks().stream().filter(t->t.completed()).count();
  long activeAutomations = au.workflows().stream().filter(w->w.enabled()).count();
  return Map.of(
   "finance", fin,
   "productivity", Map.of("tasksOpen",tasksOpen,"tasksDone",tasksDone,"tasks",prod.tasks()),
   "study", st,
   "workspace", Map.of("documents", ws.documents().size(), "folders", ws.folders().size()),
   "automation", Map.of("active", activeAutomations, "total", au.workflows().size())
  );
 }
}
