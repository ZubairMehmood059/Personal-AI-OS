package com.personalaios.study;
import com.personalaios.user.User; import jakarta.persistence.*; import org.hibernate.annotations.JdbcTypeCode; import org.hibernate.type.SqlTypes; import java.math.BigDecimal; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="study_courses") class StudyCourse {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String code; @Column(nullable=false) private String title; @Column(nullable=false) private int credits; @Column(nullable=false) private String grade="";
 @Column(nullable=false) private String professor=""; @Column(nullable=false) private String schedule=""; @Column(nullable=false) private String room="";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getCode(){return code;} public void setCode(String v){this.code=v;}
 public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public int getCredits(){return credits;} public void setCredits(int v){this.credits=v;}
 public String getGrade(){return grade;} public void setGrade(String v){this.grade=v;} public String getProfessor(){return professor;} public void setProfessor(String v){this.professor=v;}
 public String getSchedule(){return schedule;} public void setSchedule(String v){this.schedule=v;} public String getRoom(){return room;} public void setRoom(String v){this.room=v;}
}
@Entity @Table(name="study_assignments") class StudyAssignment {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(name="course_code",nullable=false) private String courseCode; @Column(name="due_label",nullable=false) private String dueLabel;
 @Column(nullable=false) private String weight=""; @Column(nullable=false, precision=5,scale=4) private BigDecimal progress=BigDecimal.ZERO;
 @JdbcTypeCode(SqlTypes.JSON) @Column(name="checklist_json", columnDefinition="jsonb", nullable=false) private String checklistJson="[]";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;}
 public String getCourseCode(){return courseCode;} public void setCourseCode(String v){this.courseCode=v;} public String getDueLabel(){return dueLabel;} public void setDueLabel(String v){this.dueLabel=v;}
 public String getWeight(){return weight;} public void setWeight(String v){this.weight=v;} public BigDecimal getProgress(){return progress;} public void setProgress(BigDecimal v){this.progress=v;}
 public String getChecklistJson(){return checklistJson;} public void setChecklistJson(String v){this.checklistJson=v;}
}
@Entity @Table(name="study_exams") class StudyExam {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(name="course_code",nullable=false) private String courseCode; @Column(nullable=false) private String title; @Column(name="days_away",nullable=false) private int daysAway;
 @Column(name="date_label",nullable=false) private String dateLabel; @Column(nullable=false) private String room=""; @Column(nullable=false) private int readiness=0;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getCourseCode(){return courseCode;} public void setCourseCode(String v){this.courseCode=v;}
 public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public int getDaysAway(){return daysAway;} public void setDaysAway(int v){this.daysAway=v;}
 public String getDateLabel(){return dateLabel;} public void setDateLabel(String v){this.dateLabel=v;} public String getRoom(){return room;} public void setRoom(String v){this.room=v;}
 public int getReadiness(){return readiness;} public void setReadiness(int v){this.readiness=v;}
}
@Entity @Table(name="study_blocks") class StudyBlock {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(name="course_code",nullable=false) private String courseCode; @Column(name="day_label",nullable=false) private String dayLabel;
 @Column(name="time_label",nullable=false) private String timeLabel; @Column(name="duration_min",nullable=false) private int durationMin; @Column(nullable=false) private String status="queued";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;}
 public String getCourseCode(){return courseCode;} public void setCourseCode(String v){this.courseCode=v;} public String getDayLabel(){return dayLabel;} public void setDayLabel(String v){this.dayLabel=v;}
 public String getTimeLabel(){return timeLabel;} public void setTimeLabel(String v){this.timeLabel=v;} public int getDurationMin(){return durationMin;} public void setDurationMin(int v){this.durationMin=v;}
 public String getStatus(){return status;} public void setStatus(String v){this.status=v;}
}
