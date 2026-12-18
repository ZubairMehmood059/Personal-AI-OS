package com.personalaios.workspace;
import com.personalaios.common.ApiException; import com.personalaios.user.*; import com.personalaios.workspace.WorkspaceDtos.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.util.*;
@Service
public class WorkspaceService {
 private final UserRepository users; private final WorkspaceFolderRepository folders; private final WorkspaceDocumentRepository docs;
 public WorkspaceService(UserRepository users,WorkspaceFolderRepository folders,WorkspaceDocumentRepository docs){this.users=users;this.folders=folders;this.docs=docs;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 private WorkspaceFolderEntity folder(UUID uid,UUID id){return folders.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Folder not found"));}
 private WorkspaceDocumentEntity doc(UUID uid,UUID id){return docs.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Document not found"));}
 private FolderResponse toFolder(WorkspaceFolderEntity f){return new FolderResponse(f.getId().toString(),f.getName());}
 private DocumentResponse toDoc(WorkspaceDocumentEntity d){return new DocumentResponse(d.getId().toString(),d.getTitle(),d.getCategory(),d.getFolder()==null?null:d.getFolder().getId().toString(),d.getFileName(),d.getMimeType(),d.getSizeBytes(),d.getSizeLabel(),d.getUpdatedAtLabel(),d.isFavorite(),d.getContentState(),d.getSummary(),d.getTakeawaysJson());}
 @Transactional(readOnly=true) public WorkspaceSnapshot snapshot(UUID uid){ return new WorkspaceSnapshot(folders.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(this::toFolder).toList(), docs.findAllByUserIdOrderByUpdatedAtDesc(uid).stream().map(this::toDoc).toList()); }
 @Transactional public FolderResponse createFolder(UUID uid, FolderRequest r){ var f=new WorkspaceFolderEntity(); f.setUser(user(uid)); f.setName(r.name().trim()); folders.save(f); return toFolder(f); }
 @Transactional public FolderResponse updateFolder(UUID uid, UUID id, FolderRequest r){ var f=folder(uid,id); f.setName(r.name().trim()); return toFolder(f); }
 @Transactional public void deleteFolder(UUID uid, UUID id){ var f=folder(uid,id); docs.findAllByUserIdOrderByUpdatedAtDesc(uid).stream().filter(d->d.getFolder()!=null && f.getId().equals(d.getFolder().getId())).forEach(d->d.setFolder(null)); folders.delete(f); }
 @Transactional public DocumentResponse createDocument(UUID uid, DocumentRequest r){ var d=new WorkspaceDocumentEntity(); d.setUser(user(uid)); apply(uid,d,r); docs.save(d); return toDoc(d); }
 @Transactional public DocumentResponse updateDocument(UUID uid, UUID id, DocumentRequest r){ var d=doc(uid,id); apply(uid,d,r); return toDoc(d); }
 @Transactional public void deleteDocument(UUID uid, UUID id){ docs.delete(doc(uid,id)); }
 @Transactional(readOnly=true) public List<DocumentResponse> search(UUID uid,String q){ if(q==null||q.isBlank()) return List.of(); return docs.findAllByUserIdAndTitleContainingIgnoreCase(uid,q.trim()).stream().map(this::toDoc).toList(); }
 private void apply(UUID uid, WorkspaceDocumentEntity d, DocumentRequest r){ d.setTitle(r.title().trim()); d.setCategory(r.category()); d.setFolder(r.folderId()!=null && !r.folderId().isBlank()? folder(uid,UUID.fromString(r.folderId())):null); d.setFileName(r.fileName()); d.setMimeType(r.mimeType()); d.setSizeBytes(r.sizeBytes()); d.setSizeLabel(r.sizeLabel()==null?"":r.sizeLabel()); d.setUpdatedAtLabel(r.updatedAt()==null?"":r.updatedAt()); d.setFavorite(Boolean.TRUE.equals(r.favorite())); d.setContentState(r.contentState()==null?"metadata-only":r.contentState()); d.setSummary(r.summary()==null?"":r.summary()); d.setTakeawaysJson(r.takeawaysJson()==null?"[]":r.takeawaysJson()); }
}
