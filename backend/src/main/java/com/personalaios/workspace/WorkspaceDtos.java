package com.personalaios.workspace;
import jakarta.validation.constraints.*; import java.util.List;
public class WorkspaceDtos {
 public record FolderRequest(@NotBlank @Size(max = 160) String name) {}
 public record FolderResponse(String id,String name) {}
 public record DocumentRequest(
         @NotBlank @Size(max = 240) String title,
         @NotBlank @Size(max = 30) @Pattern(regexp = "^(?i)(pdf|notes|slides|sheets)$") String category,
         @Size(max = 64) String folderId,
         @Size(max = 255) String fileName,
         @Size(max = 160) String mimeType,
         @Min(0) @Max(52428800) Long sizeBytes,
         @Size(max = 60) String sizeLabel,
         @Size(max = 80) String updatedAt,
         Boolean favorite,
         @Size(max = 30) @Pattern(regexp = "^(?i)(metadata-only|seed-preview|stored)$") String contentState,
         @Size(max = 4000) String summary,
         @Size(max = 20000) String takeawaysJson) {}
 public record DocumentResponse(String id,String title,String category,String folderId,String fileName,String mimeType,Long sizeBytes,String sizeLabel,String updatedAt,boolean favorite,String contentState,String summary,String takeawaysJson,String checksumSha256) {}
 public record WorkspaceSnapshot(List<FolderResponse> folders,List<DocumentResponse> documents) {}
}
