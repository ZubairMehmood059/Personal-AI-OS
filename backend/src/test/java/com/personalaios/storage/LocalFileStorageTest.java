package com.personalaios.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

class LocalFileStorageTest {

    @TempDir
    Path tempDir;

    @Test
    void storesReadsDeletesAndRejectsTraversalKeys() throws IOException {
        Path root = tempDir.resolve("private-root");
        LocalFileStorage storage = new LocalFileStorage(root);
        Path source = tempDir.resolve("source.bin");
        byte[] content = new byte[]{0, 1, 2, 3, (byte) 0xFF, 42};
        Files.write(source, content);

        String key = "users/user-1/documents/object-1";
        storage.put(key, source, "application/octet-stream", content.length);
        assertTrue(storage.exists(key));
        StorageProvider.StoredObject stored = storage.open(key);
        assertEquals(content.length, stored.sizeBytes());
        try (var in = stored.stream()) {
            assertArrayEquals(content, in.readAllBytes());
        }
        try (Stream<Path> files = Files.walk(root)) {
            assertTrue(files.noneMatch(p -> p.getFileName().toString().startsWith(".upload-")));
        }

        storage.delete(key);
        assertFalse(storage.exists(key));
        storage.delete(key); // idempotent
        assertThrows(StorageObjectNotFoundException.class, () -> storage.open(key));

        String[] invalidKeys = {
                "../escape", "users/../../escape", "users/../escape", "users\\escape",
                "/users/escape", "users//escape", "users/./escape", "users/escape.pdf",
                "users/%2e%2e/escape", "", " "
        };
        for (String invalid : invalidKeys) {
            assertThrows(StorageException.class, () -> storage.put(invalid, source, "application/pdf", content.length),
                    "expected invalid key rejection: " + invalid);
            assertThrows(StorageException.class, () -> storage.delete(invalid),
                    "expected invalid key rejection: " + invalid);
        }
    }

    @Test
    void failedWriteLeavesNoTemporaryFiles() throws IOException {
        Path root = tempDir.resolve("private-root");
        LocalFileStorage storage = new LocalFileStorage(root);
        Path source = tempDir.resolve("source.txt");
        byte[] content = "hello".getBytes(StandardCharsets.UTF_8);
        Files.write(source, content);

        // A regular file where a directory is needed forces the write to fail.
        Files.write(root.resolve("users"), "blocker".getBytes(StandardCharsets.UTF_8));
        assertThrows(StorageException.class,
                () -> storage.put("users/blocked/documents/object-2", source, "text/plain", content.length));

        try (Stream<Path> files = Files.walk(root)) {
            assertTrue(files.noneMatch(p -> p.getFileName().toString().startsWith(".upload-")));
        }
    }
}
