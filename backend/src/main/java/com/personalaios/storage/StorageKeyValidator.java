package com.personalaios.storage;

import java.util.regex.Pattern;

/** Validates server-generated object keys before any provider resolves them. */
public final class StorageKeyValidator {

    private static final Pattern SEGMENT = Pattern.compile("[A-Za-z0-9_-]{1,128}");
    private static final int MAX_KEY_LENGTH = 255;

    private StorageKeyValidator() {
    }

    public static String requireValid(String key) {
        if (key == null || key.isBlank() || key.length() > MAX_KEY_LENGTH) {
            throw new StorageException("Invalid storage key");
        }
        if (key.startsWith("/") || key.endsWith("/") || key.contains("\\")
                || key.contains("..") || key.contains("//")) {
            throw new StorageException("Invalid storage key");
        }
        String[] segments = key.split("/", -1);
        for (String segment : segments) {
            if (!SEGMENT.matcher(segment).matches()) {
                throw new StorageException("Invalid storage key");
            }
        }
        return key;
    }
}
