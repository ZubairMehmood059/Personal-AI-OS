package com.personalaios.activity;
import com.personalaios.user.User; import jakarta.persistence.*; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="activity_log") class ActivityLogEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(name="module_code",nullable=false) private String moduleCode; @Column(name="module_label",nullable=false) private String moduleLabel;
 @Column(nullable=false) private String title; @Column(nullable=false,columnDefinition="text") private String detail=""; @Column(name="created_at",nullable=false) private Instant createdAt;
 @PrePersist void p(){ if(createdAt==null) createdAt=Instant.now(); }
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getModuleCode(){return moduleCode;} public void setModuleCode(String v){this.moduleCode=v;} public String getModuleLabel(){return moduleLabel;} public void setModuleLabel(String v){this.moduleLabel=v;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getDetail(){return detail;} public void setDetail(String v){this.detail=v;} public Instant getCreatedAt(){return createdAt;}
}
@Entity @Table(name="notifications") class NotificationEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String code; @Column(nullable=false) private String title; @Column(nullable=false,columnDefinition="text") private String body=""; @Column(name="module_code",nullable=false) private String moduleCode;
 @Column(nullable=false) private String route="/"; @Column(name="time_label",nullable=false) private String timeLabel=""; @Column(nullable=false) private boolean read=false; @Column(nullable=false) private boolean dismissed=false; @Column(name="created_at",nullable=false) private Instant createdAt;
 @PrePersist void p(){ if(createdAt==null) createdAt=Instant.now(); }
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getCode(){return code;} public void setCode(String v){this.code=v;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getBody(){return body;} public void setBody(String v){this.body=v;} public String getModuleCode(){return moduleCode;} public void setModuleCode(String v){this.moduleCode=v;} public String getRoute(){return route;} public void setRoute(String v){this.route=v;} public String getTimeLabel(){return timeLabel;} public void setTimeLabel(String v){this.timeLabel=v;} public boolean isRead(){return read;} public void setRead(boolean v){this.read=v;} public boolean isDismissed(){return dismissed;} public void setDismissed(boolean v){this.dismissed=v;}
}
