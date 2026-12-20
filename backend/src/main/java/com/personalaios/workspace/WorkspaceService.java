package com.personalaios.workspace;

import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import com.personalaios.storage.StorageException;
import com.personalaios.storage.StorageObjectNotFoundException;
import com.personalaios.storage.StorageProvider;
import com.personalaios.user.User;
import com.personalaios.user.UserRepository;
import com.personalaios.workspace.WorkspaceDtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

@Service
public class WorkspaceService {

    private static final Logger log = LoggerFactory.getLogger(WorkspaceService.class);

    private final UserRepository users;
    private final WorkspaceFolderRepository folders;
    private final WorkspaceDocumentRepository docs;
    private final StorageProvider storage;
    private final AppProperties props;
    private final TransactionTemplate transactions;

    public WorkspaceService(UserRepository users, WorkspaceFolderRepository folders,
                            WorkspaceDocumentRepository docs, StorageProvider storage,
                            AppProperties props, PlatformTransactionManager transactionManager) {
        this.users = users;
        this.folders = folders;
        this.docs = docs;
        this.storage = storage;
        this.props = props;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    public record DownloadPayload(String fileName, String mimeType, long sizeBytes, InputStream stream) {
    }

    private User user(UUID id) {
        return users.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
    }

    private WorkspaceFolderEntity folder(UUID uid, UUID id) {
        return folders.findByIdAndUserId(id, uid).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Folder not found"));
    }

    private WorkspaceDocumentEntity doc(UUID uid, UUID id) {
        return docs.findByIdAndUserId(id, uid).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Document not found"));
    }

    private FolderResponse toFolder(WorkspaceFolderEntity f) {
        return new FolderResponse(f.getId().toString(), f.getName());
    }

    private DocumentResponse toDoc(WorkspaceDocumentEntity d) {
        return new DocumentResponse(d.getId().toString(), d.getTitle(), d.getCategory(),
                d.getFolder() == null ? null : d.getFolder().getId().toString(), d.getFileName(),
                d.getMimeType(), d.getSizeBytes(), d.getSizeLabel(), d.getUpdatedAtLabel(), d.isFavorite(),
                d.getContentState(), d.getSummary(), d.getTakeawaysJson(), d.getChecksumSha256());
    }

    @Transactional(readOnly = true)
    public WorkspaceSnapshot snapshot(UUID uid) {
        return new WorkspaceSnapshot(
                folders.findAllByUserIdOrderByCreatedAtAsc(uid).stream().map(this::toFolder).toList(),
                docs.findAllByUserIdOrderByUpdatedAtDesc(uid).stream().map(this::toDoc).toList());
    }

    @Transactional
    public FolderResponse createFolder(UUID uid, FolderRequest r) {
        var f = new WorkspaceFolderEntity();
        f.setUser(user(uid));
        f.setName(r.name().trim());
        folders.save(f);
        return toFolder(f);
    }

    @Transactional
    public FolderResponse updateFolder(UUID uid, UUID id, FolderRequest r) {
        var f = folder(uid, id);
        f.setName(r.name().trim());
        return toFolder(f);
    }

    @Transactional
    public void deleteFolder(UUID uid, UUID id) {
        var f = folder(uid, id);
        docs.findAllByUserIdOrderByUpdatedAtDesc(uid).stream()
                .filter(d -> d.getFolder() != null && f.getId().equals(d.getFolder().getId()))
                .forEach(d -> d.setFolder(null));
        folders.delete(f);
    }

    @Transactional
    public DocumentResponse createDocument(UUID uid, DocumentRequest r) {
        var d = new WorkspaceDocumentEntity();
        d.setUser(user(uid));
        apply(uid, d, r);
        docs.save(d);
        return toDoc(d);
    }

    @Transactional
    public DocumentResponse updateDocument(UUID uid, UUID id, DocumentRequest r) {
        var d = doc(uid, id);
        apply(uid, d, r);
        return toDoc(d);
    }

    @Transactional
    public void deleteDocument(UUID uid, UUID id) {
        var d = doc(uid, id);
        String storageKey = d.getStorageKey();
        String storageProvider = d.getStorageProvider();
        if (storageKey != null && !storage.providerName().equals(storageProvider)) {
            throw new ApiException(HttpStatus.CONFLICT, "STORAGE_PROVIDER_MISMATCH",
                    "Stored file is owned by a different storage provider. Run storage migration before deleting.");
        }
        docs.delete(d);
        docs.flush();
        if (storageKey != null) {
            try {
                storage.delete(storageKey);
            } catch (StorageException e) {
                log.warn("Stored object deletion failed for document {}", id);
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE",
                        "Stored file could not be deleted. Please try again.");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> search(UUID uid, String q) {
        if (q == null || q.isBlank()) return List.of();
        return docs.findAllByUserIdAndTitleContainingIgnoreCase(uid, q.trim()).stream().map(this::toDoc).toList();
    }

    /**
     * Stores real file bytes outside PostgreSQL, then inserts metadata in an
     * explicit transaction. A failed metadata transaction compensates by
     * deleting the stored object.
     */
    public DocumentResponse uploadDocument(UUID uid, MultipartFile file, String title,
                                           String category, String folderId) {
        if (file == null || file.isEmpty() || file.getSize() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Choose a non-empty file to upload.");
        }
        long maxBytes = props.storageMaxUploadBytes();
        if (file.getSize() > maxBytes) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE",
                    "File exceeds the configured upload size limit.");
        }
        if (title != null && title.trim().length() > 240) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Title must be at most 240 characters.");
        }
        String sanitized = WorkspaceFileSupport.sanitizeFileName(file.getOriginalFilename());
        Path staged = null;
        try {
            staged = Files.createTempFile("workspace-upload-", ".tmp");
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long sizeBytes = copyWithLimit(file, staged, digest, maxBytes);
            if (sizeBytes == 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Choose a non-empty file to upload.");
            }
            WorkspaceFileSupport.DetectedFile detected = WorkspaceFileSupport.detect(staged, sanitized);
            String canonicalName = WorkspaceFileSupport.canonicalFileName(sanitized, detected);
            String normalizedCategory = WorkspaceFileSupport.normalizeCategory(category, detected);
            String checksum = HexFormat.of().formatHex(digest.digest());
            String storageKey = "users/" + uid + "/documents/" + UUID.randomUUID();
            try {
                storage.put(storageKey, staged, detected.mimeType(), sizeBytes);
            } catch (StorageException e) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE",
                        "File storage is temporarily unavailable. Nothing was saved.");
            }
            try {
                DocumentResponse response = transactions.execute(status -> {
                    User owner = user(uid);
                    WorkspaceFolderEntity targetFolder = resolveFolder(uid, folderId);
                    String uniqueName = uniqueFileName(uid, canonicalName);
                    String effectiveTitle = (title == null || title.isBlank())
                            ? WorkspaceFileSupport.deriveTitle(uniqueName)
                            : title.trim();
                    WorkspaceDocumentEntity d = new WorkspaceDocumentEntity();
                    d.setUser(owner);
                    d.setFolder(targetFolder);
                    d.setTitle(effectiveTitle);
                    d.setCategory(normalizedCategory);
                    d.setFileName(uniqueName);
                    d.setMimeType(detected.mimeType());
                    d.setSizeBytes(sizeBytes);
                    d.setSizeLabel(WorkspaceFileSupport.formatFileSize(sizeBytes));
                    d.setUpdatedAtLabel(Instant.now().toString());
                    d.setFavorite(false);
                    d.setContentState("stored");
                    d.setSummary("");
                    d.setTakeawaysJson("[]");
                    d.setStorageKey(storageKey);
                    d.setStorageProvider(storage.providerName());
                    d.setChecksumSha256(checksum);
                    docs.saveAndFlush(d);
                    return toDoc(d);
                });
                if (response == null) {
                    throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED",
                            "The uploaded file could not be saved.");
                }
                return response;
            } catch (RuntimeException e) {
                cleanupObject(storageKey);
                throw e;
            }
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED",
                    "The uploaded file could not be processed. Nothing was saved.");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 digest is unavailable", e);
        } finally {
            if (staged != null) {
                try {
                    Files.deleteIfExists(staged);
                } catch (IOException ignored) {
                    // Best-effort temporary staging cleanup.
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public DownloadPayload openDocument(UUID uid, UUID id) {
        var d = doc(uid, id);
        if (d.getStorageKey() == null || d.getStorageProvider() == null
                || !"stored".equals(d.getContentState())) {
            throw new ApiException(HttpStatus.CONFLICT, "FILE_NOT_STORED",
                    "This document has metadata only; no file is stored.");
        }
        if (!storage.providerName().equals(d.getStorageProvider())) {
            throw new ApiException(HttpStatus.CONFLICT, "STORAGE_PROVIDER_MISMATCH",
                    "Stored file is owned by a different storage provider. Run storage migration first.");
        }
        StorageProvider.StoredObject object;
        try {
            object = storage.open(d.getStorageKey());
        } catch (StorageObjectNotFoundException e) {
            throw new ApiException(HttpStatus.NOT_FOUND, "FILE_NOT_FOUND", "Stored file could not be found.");
        } catch (StorageException e) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE",
                    "File storage is temporarily unavailable. Please try again.");
        }
        long expected = d.getSizeBytes() == null ? -1 : d.getSizeBytes();
        if (object.sizeBytes() >= 0 && expected >= 0 && object.sizeBytes() != expected) {
            closeQuietly(object.stream());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_INTEGRITY_ERROR",
                    "Stored file size does not match its metadata.");
        }
        long size = object.sizeBytes() >= 0 ? object.sizeBytes() : Math.max(0, expected);
        String fileName = d.getFileName() == null || d.getFileName().isBlank() ? "document" : d.getFileName();
        String mimeType = d.getMimeType() == null || d.getMimeType().isBlank()
                ? "application/octet-stream" : d.getMimeType();
        return new DownloadPayload(fileName, mimeType, size, object.stream());
    }

    private void apply(UUID uid, WorkspaceDocumentEntity d, DocumentRequest r) {
        d.setTitle(r.title().trim());
        d.setCategory(r.category());
        d.setFolder(resolveFolder(uid, r.folderId()));
        if (d.getStorageKey() == null) {
            // Legacy metadata-only compatibility; this endpoint can never create a stored file.
            d.setFileName(r.fileName());
            d.setMimeType(r.mimeType());
            d.setSizeBytes(r.sizeBytes());
            d.setSizeLabel(r.sizeLabel() == null ? "" : r.sizeLabel());
            d.setContentState("seed-preview".equals(r.contentState()) ? "seed-preview" : "metadata-only");
        }
        d.setUpdatedAtLabel(r.updatedAt() == null ? "" : r.updatedAt());
        d.setFavorite(Boolean.TRUE.equals(r.favorite()));
        d.setSummary(r.summary() == null ? "" : r.summary());
        d.setTakeawaysJson(r.takeawaysJson() == null ? "[]" : r.takeawaysJson());
    }

    private WorkspaceFolderEntity resolveFolder(UUID uid, String folderId) {
        if (folderId == null || folderId.isBlank()) return null;
        UUID folderUuid;
        try {
            folderUuid = UUID.fromString(folderId.trim());
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Invalid folderId");
        }
        return folder(uid, folderUuid);
    }

    private String uniqueFileName(UUID uid, String canonicalName) {
        String candidate = canonicalName;
        for (int sequence = 2; docs.existsByUserIdAndFileNameIgnoreCase(uid, candidate); sequence++) {
            if (sequence > 10000) {
                throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_FILE_NAME",
                        "Could not allocate a unique file name.");
            }
            candidate = WorkspaceFileSupport.withDuplicateSuffix(canonicalName, sequence);
        }
        return candidate;
    }

    private long copyWithLimit(MultipartFile file, Path target, MessageDigest digest, long maxBytes)
            throws IOException {
        long total = 0;
        byte[] buffer = new byte[8192];
        try (InputStream in = file.getInputStream();
             OutputStream out = Files.newOutputStream(target);
             DigestOutputStream digestOut = new DigestOutputStream(out, digest)) {
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > maxBytes) {
                    throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE",
                            "File exceeds the configured upload size limit.");
                }
                digestOut.write(buffer, 0, read);
            }
        }
        return total;
    }

    private void cleanupObject(String storageKey) {
        try {
            storage.delete(storageKey);
        } catch (RuntimeException cleanupError) {
            log.warn("Orphaned storage cleanup failed after upload rollback (key={}, reason={})",
                    storageKey, cleanupError.getClass().getSimpleName());
        }
    }

    private static void closeQuietly(InputStream stream) {
        try {
            stream.close();
        } catch (IOException ignored) {
            // Best-effort stream cleanup.
        }
    }
}
