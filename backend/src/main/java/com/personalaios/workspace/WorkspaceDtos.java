package com.personalaios.workspace;
import jakarta.validation.constraints.*; import java.util.List;
public class WorkspaceDtos {
 public record FolderRequest(@NotBlank String name) {}
 public record FolderResponse(String id,String name) {}
 public record DocumentRequest(@NotBlank String title,@NotBlank String category,String folderId,String fileName,String mimeType,Long sizeBytes,String sizeLabel,String updatedAt,Boolean favorite,String contentState,String summary,String takeawaysJson) {}
 public record DocumentResponse(String id,String title,String category,String folderId,String fileName,String mimeType,Long sizeBytes,String sizeLabel,String updatedAt,boolean favorite,String contentState,String summary,String takeawaysJson,String checksumSha256) {}
 public record WorkspaceSnapshot(List<FolderResponse> folders,List<DocumentResponse> documents) {}
}
