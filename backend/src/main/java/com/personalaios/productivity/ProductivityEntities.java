package com.personalaios.productivity;
import com.personalaios.user.User; import jakarta.persistence.*; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="productivity_tasks") class ProductivityTask {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(name="due_label",nullable=false) private String dueLabel; @Column(name="time_label",nullable=false) private String timeLabel;
 @Column(nullable=false) private String priority; @Column(nullable=false) private boolean completed=false; @Column(name="course_code") private String courseCode;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User user){this.user=user;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;}
 public String getDueLabel(){return dueLabel;} public void setDueLabel(String v){this.dueLabel=v;} public String getTimeLabel(){return timeLabel;} public void setTimeLabel(String v){this.timeLabel=v;}
 public String getPriority(){return priority;} public void setPriority(String v){this.priority=v;} public boolean isCompleted(){return completed;} public void setCompleted(boolean v){this.completed=v;}
 public String getCourseCode(){return courseCode;} public void setCourseCode(String v){this.courseCode=v;}
}
@Entity @Table(name="productivity_simple_items") class ProductivitySimpleItem {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String kind; @Column(nullable=false) private String title; @Column(nullable=false) private String meta="";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User user){this.user=user;} public String getKind(){return kind;} public void setKind(String v){this.kind=v;}
 public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getMeta(){return meta;} public void setMeta(String v){this.meta=v;}
}
