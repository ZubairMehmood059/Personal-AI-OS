package com.personalaios.workspace;
import com.personalaios.user.User; import jakarta.persistence.*; import org.hibernate.annotations.JdbcTypeCode; import org.hibernate.type.SqlTypes; import java.time.Instant; import java.util.UUID;
@Entity @Table(name="workspace_folders") class WorkspaceFolderEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user; @Column(nullable=false) private String name;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public String getName(){return name;} public void setName(String v){this.name=v;}
}
@Entity @Table(name="workspace_documents") class WorkspaceDocumentEntity {
 @Id @GeneratedValue private UUID id; @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id",nullable=false) private User user;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="folder_id") private WorkspaceFolderEntity folder;
 @Column(nullable=false) private String title; @Column(nullable=false) private String category; @Column(name="file_name") private String fileName; @Column(name="mime_type") private String mimeType;
 @Column(name="size_bytes") private Long sizeBytes; @Column(name="size_label",nullable=false) private String sizeLabel=""; @Column(name="updated_at_label",nullable=false) private String updatedAtLabel="";
 @Column(nullable=false) private boolean favorite=false; @Column(name="content_state",nullable=false) private String contentState="metadata-only"; @Column(nullable=false) private String summary=""; @JdbcTypeCode(SqlTypes.JSON) @Column(name="takeaways_json",columnDefinition="jsonb",nullable=false) private String takeawaysJson="[]";
 @Column(name="storage_key") private String storageKey; @Column(name="storage_provider") private String storageProvider; @Column(name="checksum_sha256") private String checksumSha256;
 @Column(name="created_at",nullable=false) private Instant createdAt; @Column(name="updated_at",nullable=false) private Instant updatedAt;
 @PrePersist void p(){var n=Instant.now(); if(createdAt==null)createdAt=n; if(updatedAt==null)updatedAt=n;} @PreUpdate void u(){updatedAt=Instant.now();}
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User u){this.user=u;} public WorkspaceFolderEntity getFolder(){return folder;} public void setFolder(WorkspaceFolderEntity f){this.folder=f;}
 public String getTitle(){return title;} public void setTitle(String v){this.title=v;} public String getCategory(){return category;} public void setCategory(String v){this.category=v;} public String getFileName(){return fileName;} public void setFileName(String v){this.fileName=v;}
 public String getMimeType(){return mimeType;} public void setMimeType(String v){this.mimeType=v;} public Long getSizeBytes(){return sizeBytes;} public void setSizeBytes(Long v){this.sizeBytes=v;} public String getSizeLabel(){return sizeLabel;} public void setSizeLabel(String v){this.sizeLabel=v;}
 public String getUpdatedAtLabel(){return updatedAtLabel;} public void setUpdatedAtLabel(String v){this.updatedAtLabel=v;} public boolean isFavorite(){return favorite;} public void setFavorite(boolean v){this.favorite=v;} public String getContentState(){return contentState;} public void setContentState(String v){this.contentState=v;}
 public String getSummary(){return summary;} public void setSummary(String v){this.summary=v;} public String getTakeawaysJson(){return takeawaysJson;} public void setTakeawaysJson(String v){this.takeawaysJson=v;}
 public String getStorageKey(){return storageKey;} public void setStorageKey(String v){this.storageKey=v;} public String getStorageProvider(){return storageProvider;} public void setStorageProvider(String v){this.storageProvider=v;} public String getChecksumSha256(){return checksumSha256;} public void setChecksumSha256(String v){this.checksumSha256=v;}
}
