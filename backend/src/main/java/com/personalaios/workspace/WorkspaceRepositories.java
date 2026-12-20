package com.personalaios.workspace;
import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
interface WorkspaceFolderRepository extends JpaRepository<WorkspaceFolderEntity,UUID>{ List<WorkspaceFolderEntity> findAllByUserIdOrderByCreatedAtAsc(UUID userId); Optional<WorkspaceFolderEntity> findByIdAndUserId(UUID id,UUID userId); }
interface WorkspaceDocumentRepository extends JpaRepository<WorkspaceDocumentEntity,UUID>{ List<WorkspaceDocumentEntity> findAllByUserIdOrderByUpdatedAtDesc(UUID userId); Optional<WorkspaceDocumentEntity> findByIdAndUserId(UUID id,UUID userId); List<WorkspaceDocumentEntity> findAllByUserIdAndTitleContainingIgnoreCase(UUID userId,String q); boolean existsByUserIdAndFileNameIgnoreCase(UUID userId,String fileName); }
