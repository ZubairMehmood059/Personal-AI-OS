package com.personalaios.automation;
import com.personalaios.automation.AutomationDtos.*; import com.personalaios.common.ApiException; import com.personalaios.user.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.time.Instant; import java.util.*;
@Service
public class AutomationService {
 private final UserRepository users; private final AutomationWorkflowRepository workflows; private final AutomationLogRepository logs;
 public AutomationService(UserRepository users,AutomationWorkflowRepository workflows,AutomationLogRepository logs){this.users=users;this.workflows=workflows;this.logs=logs;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 private AutomationWorkflowEntity wf(UUID uid,UUID id){return workflows.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Workflow not found"));}
 private WorkflowResponse toW(AutomationWorkflowEntity w){return new WorkflowResponse(w.getId().toString(),w.getName(),w.getTriggerText(),w.getConditionText(),w.getActionText(),w.isEnabled(),w.getPermissionsJson(),w.getLastRun());}
 private LogResponse toL(AutomationLogEntity l){return new LogResponse(l.getId().toString(),l.getWorkflowName(),l.getResult(),l.getDetail(),l.getTimeLabel());}
 @Transactional(readOnly=true) public AutomationSnapshot snapshot(UUID uid){ return new AutomationSnapshot(workflows.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(this::toW).toList(), logs.findAllByUserIdOrderByCreatedAtDesc(uid).stream().map(this::toL).toList()); }
 @Transactional public WorkflowResponse create(UUID uid, WorkflowRequest r){ var w=new AutomationWorkflowEntity(); w.setUser(user(uid)); apply(w,r); workflows.save(w); return toW(w); }
 @Transactional public WorkflowResponse update(UUID uid, UUID id, WorkflowRequest r){ var w=wf(uid,id); apply(w,r); return toW(w); }
 @Transactional public void delete(UUID uid, UUID id){ workflows.delete(wf(uid,id)); }
 @Transactional public WorkflowResponse run(UUID uid, UUID id){ var w=wf(uid,id); if(!w.isEnabled()) throw new ApiException(HttpStatus.CONFLICT,"WORKFLOW_DISABLED","Workflow is disabled"); // safe no-op execution record; external side effects require explicit integrations.
 w.setLastRun(Instant.now().toString()); AutomationLogEntity log=new AutomationLogEntity(); log.setUser(w.getUser()); log.setWorkflowName(w.getName()); log.setResult("recorded"); log.setDetail("Run recorded. No external side effects executed (no configured integration/action executor)."); log.setTimeLabel(Instant.now().toString()); logs.save(log); return toW(w); }
 private void apply(AutomationWorkflowEntity w, WorkflowRequest r){ w.setName(r.name().trim()); w.setTriggerText(r.trigger()); w.setConditionText(r.condition()==null?"":r.condition()); w.setActionText(r.action()); w.setEnabled(r.enabled()); w.setPermissionsJson(r.permissionsJson()==null?"[]":r.permissionsJson()); }
}
