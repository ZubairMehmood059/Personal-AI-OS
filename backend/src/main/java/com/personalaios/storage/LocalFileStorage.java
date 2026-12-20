package com.personalaios.storage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * Private local filesystem storage for development and single-node
 * deployments. The root is never exposed as static content.
 */
public class LocalFileStorage implements StorageProvider {

    private final Path root;

    public LocalFileStorage(Path configuredRoot) {
        if (configuredRoot == null) {
            throw new StorageException("Local storage root is required");
        }
        try {
            Path absolute = configuredRoot.toAbsolutePath().normalize();
            Files.createDirectories(absolute);
            this.root = absolute.toRealPath();
        } catch (IOException e) {
            throw new StorageException("Local storage directory is not available", e);
        }
    }

    @Override
    public String providerName() {
        return "local";
    }

    @Override
    public void put(String key, Path source, String contentType, long sizeBytes) {
        Path target = resolve(key);
        Path temp = null;
        try {
            if (source == null || !Files.isRegularFile(source)) {
                throw new StorageException("Upload staging file is unavailable");
            }
            Path parent = target.getParent();
            Files.createDirectories(parent);
            temp = Files.createTempFile(parent, ".upload-", ".tmp");
            try (InputStream in = Files.newInputStream(source)) {
                Files.copy(in, temp, StandardCopyOption.REPLACE_EXISTING);
            }
            try {
                Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(temp, target);
            }
            temp = null;
        } catch (IOException e) {
            throw new StorageException("Local storage write failed", e);
        } finally {
            if (temp != null) {
                try {
                    Files.deleteIfExists(temp);
                } catch (IOException ignored) {
                    // Best-effort staging cleanup.
                }
            }
        }
    }

    @Override
    public StoredObject open(String key) {
        Path path = resolve(key);
        try {
            long size = Files.size(path);
            return new StoredObject(Files.newInputStream(path), size);
        } catch (NoSuchFileException e) {
            throw new StorageObjectNotFoundException("Stored object not found", e);
        } catch (IOException e) {
            if (!Files.isRegularFile(path)) {
                throw new StorageObjectNotFoundException("Stored object not found", e);
            }
            throw new StorageException("Local storage read failed", e);
        }
    }

    @Override
    public void delete(String key) {
        Path path = resolve(key);
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            throw new StorageException("Local storage delete failed", e);
        }
    }

    @Override
    public boolean exists(String key) {
        return Files.isRegularFile(resolve(key));
    }

    private Path resolve(String key) {
        String validKey = StorageKeyValidator.requireValid(key);
        Path resolved = root.resolve(validKey).normalize();
        if (!resolved.startsWith(root) || resolved.equals(root)) {
            throw new StorageException("Invalid storage key");
        }
        return resolved;
    }
}
