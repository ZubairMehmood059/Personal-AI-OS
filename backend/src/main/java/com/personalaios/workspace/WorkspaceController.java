package com.personalaios.workspace;

import com.personalaios.auth.AuthThrottleService;
import com.personalaios.auth.CurrentUser;
import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import com.personalaios.workspace.WorkspaceDtos.*;
import jakarta.validation.Valid;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.InvalidMediaTypeException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@Validated
@RestController
@RequestMapping("/api/v1/workspace")
public class WorkspaceController {

    private final WorkspaceService service;
    private final AuthThrottleService throttle;
    private final AppProperties props;

    public WorkspaceController(WorkspaceService service, AuthThrottleService throttle, AppProperties props) {
        this.service = service;
        this.throttle = throttle;
        this.props = props;
    }

    @GetMapping
    public WorkspaceSnapshot snapshot(@AuthenticationPrincipal CurrentUser u) {
        return service.snapshot(u.id());
    }

    @GetMapping("/search")
    public List<DocumentResponse> search(@AuthenticationPrincipal CurrentUser u, @RequestParam String q) {
        return service.search(u.id(), q);
    }

    @PostMapping("/folders")
    @ResponseStatus(HttpStatus.CREATED)
    public FolderResponse createFolder(@AuthenticationPrincipal CurrentUser u, @Valid @RequestBody FolderRequest r) {
        return service.createFolder(u.id(), r);
    }

    @PutMapping("/folders/{id}")
    public FolderResponse updateFolder(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id,
                                       @Valid @RequestBody FolderRequest r) {
        return service.updateFolder(u.id(), id, r);
    }

    @DeleteMapping("/folders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFolder(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id) {
        service.deleteFolder(u.id(), id);
    }

    @PostMapping("/documents")
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse createDocument(@AuthenticationPrincipal CurrentUser u,
                                           @Valid @RequestBody DocumentRequest r) {
        return service.createDocument(u.id(), r);
    }

    @PostMapping(value = "/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse uploadDocument(@AuthenticationPrincipal CurrentUser u,
                                           @RequestPart("file") MultipartFile file,
                                           @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 240) String title,
                                           @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 30) String category,
                                           @RequestParam(required = false) @jakarta.validation.constraints.Size(max = 64) String folderId) {
        if (props.authRateLimitEnabled()) {
            var d = throttle.check("workspace-upload-user", u.id().toString(), 60, Math.max(60, props.authRateLimitWindowSeconds()));
            if (!d.allowed()) {
                ApiException ex = new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Too many requests. Please try again later.");
                ex.setRetryAfterSeconds(d.retryAfterSeconds());
                throw ex;
            }
        }
        return service.uploadDocument(u.id(), file, title, category, folderId);
    }

    @GetMapping("/documents/{id}/download")
    public ResponseEntity<InputStreamResource> downloadDocument(@AuthenticationPrincipal CurrentUser u,
                                                                @PathVariable UUID id) {
        WorkspaceService.DownloadPayload file = service.openDocument(u.id(), id);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(file.mimeType());
        } catch (InvalidMediaTypeException e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.fileName(), StandardCharsets.UTF_8)
                .build();
        InputStreamResource body = new InputStreamResource(file.stream()) {
            @Override
            public String getFilename() {
                return file.fileName();
            }

            @Override
            public long contentLength() {
                return file.sizeBytes();
            }
        };
        return ResponseEntity.ok()
                .contentType(mediaType)
                .contentLength(file.sizeBytes())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(body);
    }

    @PutMapping("/documents/{id}")
    public DocumentResponse updateDocument(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id,
                                           @Valid @RequestBody DocumentRequest r) {
        return service.updateDocument(u.id(), id, r);
    }

    @DeleteMapping("/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDocument(@AuthenticationPrincipal CurrentUser u, @PathVariable UUID id) {
        service.deleteDocument(u.id(), id);
    }
}
