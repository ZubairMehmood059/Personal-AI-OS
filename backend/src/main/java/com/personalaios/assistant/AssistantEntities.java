package com.personalaios.assistant;
import com.personalaios.user.User; import jakarta.persistence.*; import org.hibernate.annotations.JdbcTypeCode; import org.hibernate.type.SqlTypes; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="assistant_threads") class AssistantThreadEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String title; @Column(name="updated_label",nullable=false) private String updatedLabel="";
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getUpdatedLabel(){return updatedLabel;} public void setUpdatedLabel(String v){this.updatedLabel=v;} public Instant getUpdatedAt(){return updatedAt;}
}
@Entity @Table(name="assistant_messages") class AssistantMessageEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="thread_id",nullable=false) private AssistantThreadEntity thread; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(nullable=false) private String role; @Column(nullable=false,columnDefinition="text") private String text; @Column(name="timestamp_label",nullable=false) private String timestampLabel="";
 @JdbcTypeCode(SqlTypes.JSON) @Column(name="attachment_json",columnDefinition="jsonb") private String attachmentJson; @JdbcTypeCode(SqlTypes.JSON) @Column(name="proposal_json",columnDefinition="jsonb") private String proposalJson; @JdbcTypeCode(SqlTypes.JSON) @Column(name="follow_ups_json",columnDefinition="jsonb",nullable=false) private String followUpsJson="[]";
 @Column(name="created_at",nullable=false) private Instant createdAt;
 @PrePersist void p(){ if(createdAt==null)createdAt=Instant.now(); }
 public UUID getId(){return id;} public AssistantThreadEntity getThread(){return thread;} public void setThread(AssistantThreadEntity v){this.thread=v;} public User getUser(){return user;} public void setUser(User u){this.user=u;}
 public String getRole(){return role;} public void setRole(String v){this.role=v;} public String getText(){return text;} public void setText(String v){this.text=v;} public String getTimestampLabel(){return timestampLabel;} public void setTimestampLabel(String v){this.timestampLabel=v;}
 public String getAttachmentJson(){return attachmentJson;} public void setAttachmentJson(String v){this.attachmentJson=v;} public String getProposalJson(){return proposalJson;} public void setProposalJson(String v){this.proposalJson=v;} public String getFollowUpsJson(){return followUpsJson;} public void setFollowUpsJson(String v){this.followUpsJson=v;}
}
