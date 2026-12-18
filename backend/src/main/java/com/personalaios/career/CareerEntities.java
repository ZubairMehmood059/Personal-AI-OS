package com.personalaios.career;
import com.personalaios.user.User; import jakarta.persistence.*; import java.math.BigDecimal; import java.time.Instant; import java.time.LocalDate; import java.util.UUID;
@Entity @Table(name="career_goals") class CareerGoalEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(nullable=false) private String focus=""; @Column(nullable=false) private String horizon=""; @Column(nullable=false,precision=5,scale=4) private BigDecimal progress=BigDecimal.ZERO;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getFocus(){return focus;} public void setFocus(String v){this.focus=v;} public String getHorizon(){return horizon;} public void setHorizon(String v){this.horizon=v;} public BigDecimal getProgress(){return progress;} public void setProgress(BigDecimal v){this.progress=v;}
}
@Entity @Table(name="career_skills") class CareerSkillEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String name; @Column(nullable=false,precision=5,scale=4) private BigDecimal proficiency=BigDecimal.ZERO;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getName(){return name;} public void setName(String v){this.name=v;} public BigDecimal getProficiency(){return proficiency;} public void setProficiency(BigDecimal v){this.proficiency=v;}
}
@Entity @Table(name="career_milestones") class CareerMilestoneEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(nullable=false) private boolean done=false;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public boolean isDone(){return done;} public void setDone(boolean v){this.done=v;}
}
@Entity @Table(name="career_projects") class CareerProjectEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String name; @Column(nullable=false) private String summary=""; @Column(nullable=false) private String stack="";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getName(){return name;} public void setName(String v){this.name=v;} public String getSummary(){return summary;} public void setSummary(String v){this.summary=v;} public String getStack(){return stack;} public void setStack(String v){this.stack=v;}
}
@Entity @Table(name="career_applications") class CareerApplicationEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String role; @Column(nullable=false) private String company; @Column(nullable=false) private String status; @Column(name="updated_label",nullable=false) private String updatedLabel=""; @Column(name="next_step",nullable=false) private String nextStep=""; @Column(name="activity_date") private LocalDate activityDate;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getRole(){return role;} public void setRole(String v){this.role=v;} public String getCompany(){return company;} public void setCompany(String v){this.company=v;} public String getStatus(){return status;} public void setStatus(String v){this.status=v;} public String getUpdatedLabel(){return updatedLabel;} public void setUpdatedLabel(String v){this.updatedLabel=v;} public String getNextStep(){return nextStep;} public void setNextStep(String v){this.nextStep=v;} public LocalDate getActivityDate(){return activityDate;} public void setActivityDate(LocalDate v){this.activityDate=v;}
}
