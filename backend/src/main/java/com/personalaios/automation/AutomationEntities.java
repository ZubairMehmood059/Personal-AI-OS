package com.personalaios.automation;
import com.personalaios.user.User; import jakarta.persistence.*; import org.hibernate.annotations.JdbcTypeCode; import org.hibernate.type.SqlTypes; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="automation_workflows") class AutomationWorkflowEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String name; @Column(name="trigger_text",nullable=false) private String triggerText; @Column(name="condition_text",nullable=false) private String conditionText="";
 @Column(name="action_text",nullable=false) private String actionText; @Column(nullable=false) private boolean enabled=true; @JdbcTypeCode(SqlTypes.JSON) @Column(name="permissions_json",columnDefinition="jsonb",nullable=false) private String permissionsJson="[]"; @Column(name="last_run",nullable=false) private String lastRun="Never";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getName(){return name;} public void setName(String v){this.name=v;} public String getTriggerText(){return triggerText;} public void setTriggerText(String v){this.triggerText=v;}
 public String getConditionText(){return conditionText;} public void setConditionText(String v){this.conditionText=v;} public String getActionText(){return actionText;} public void setActionText(String v){this.actionText=v;} public boolean isEnabled(){return enabled;} public void setEnabled(boolean v){this.enabled=v;}
 public String getPermissionsJson(){return permissionsJson;} public void setPermissionsJson(String v){this.permissionsJson=v;} public String getLastRun(){return lastRun;} public void setLastRun(String v){this.lastRun=v;}
}
@Entity @Table(name="automation_logs") class AutomationLogEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(name="workflow_name",nullable=false) private String workflowName; @Column(nullable=false) private String result; @Column(nullable=false) private String detail=""; @Column(name="time_label",nullable=false) private String timeLabel=""; @Column(name="created_at",nullable=false) private Instant createdAt;
 @PrePersist void p(){ if(createdAt==null)createdAt=Instant.now(); }
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getWorkflowName(){return workflowName;} public void setWorkflowName(String v){this.workflowName=v;} public String getResult(){return result;} public void setResult(String v){this.result=v;} public String getDetail(){return detail;} public void setDetail(String v){this.detail=v;} public String getTimeLabel(){return timeLabel;} public void setTimeLabel(String v){this.timeLabel=v;} public Instant getCreatedAt(){return createdAt;}
}
