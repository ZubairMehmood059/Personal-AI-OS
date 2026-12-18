package com.personalaios.workspace;
import com.personalaios.auth.CurrentUser; import com.personalaios.workspace.WorkspaceDtos.*; import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.*;
@RestController @RequestMapping("/api/v1/workspace")
public class WorkspaceController {
 private final WorkspaceService service; public WorkspaceController(WorkspaceService service){this.service=service;}
 @GetMapping public WorkspaceSnapshot snapshot(@AuthenticationPrincipal CurrentUser u){ return service.snapshot(u.id()); }
 @GetMapping("/search") public List<DocumentResponse> search(@AuthenticationPrincipal CurrentUser u, @RequestParam String q){ return service.search(u.id(), q); }
 @PostMapping("/folders") @ResponseStatus(HttpStatus.CREATED) public FolderResponse createFolder(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody FolderRequest r){ return service.createFolder(u.id(),r); }
 @PutMapping("/folders/{id}") public FolderResponse updateFolder(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody FolderRequest r){ return service.updateFolder(u.id(),id,r); }
 @DeleteMapping("/folders/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteFolder(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteFolder(u.id(),id); }
 @PostMapping("/documents") @ResponseStatus(HttpStatus.CREATED) public DocumentResponse createDocument(@AuthenticationPrincipal CurrentUser u,@Valid @RequestBody DocumentRequest r){ return service.createDocument(u.id(),r); }
 @PutMapping("/documents/{id}") public DocumentResponse updateDocument(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id,@Valid @RequestBody DocumentRequest r){ return service.updateDocument(u.id(),id,r); }
 @DeleteMapping("/documents/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteDocument(@AuthenticationPrincipal CurrentUser u,@PathVariable UUID id){ service.deleteDocument(u.id(),id); }
}
