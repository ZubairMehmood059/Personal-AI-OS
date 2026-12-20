package com.personalaios.storage;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.nio.file.Path;

/**
 * Private S3-compatible object storage adapter. Objects are never written with
 * a public ACL and are streamed through the authenticated backend.
 */
public class S3ObjectStorage implements StorageProvider, AutoCloseable {

    private final S3Client client;
    private final String bucket;
    private final String prefix;

    public S3ObjectStorage(S3Client client, String bucket, String prefix) {
        if (client == null || bucket == null || bucket.isBlank()) {
            throw new StorageException("Object storage configuration is incomplete");
        }
        this.client = client;
        this.bucket = bucket.trim();
        this.prefix = normalizePrefix(prefix);
    }

    @Override
    public String providerName() {
        return "s3";
    }

    @Override
    public void put(String key, Path source, String contentType, long sizeBytes) {
        String objectKey = objectKey(key);
        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .contentType(contentType)
                    .contentLength(sizeBytes)
                    .build();
            client.putObject(request, RequestBody.fromFile(source));
        } catch (S3Exception e) {
            throw new StorageException("Object storage write failed", e);
        }
    }

    @Override
    public StoredObject open(String key) {
        String objectKey = objectKey(key);
        try {
            GetObjectRequest request = GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build();
            var response = client.getObject(request);
            Long length = response.response().contentLength();
            return new StoredObject(response, length == null ? -1 : length);
        } catch (NoSuchKeyException e) {
            throw new StorageObjectNotFoundException("Stored object not found", e);
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                throw new StorageObjectNotFoundException("Stored object not found", e);
            }
            throw new StorageException("Object storage read failed", e);
        }
    }

    @Override
    public void delete(String key) {
        String objectKey = objectKey(key);
        try {
            client.deleteObject(DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build());
        } catch (S3Exception e) {
            throw new StorageException("Object storage delete failed", e);
        }
    }

    @Override
    public boolean exists(String key) {
        String objectKey = objectKey(key);
        try {
            client.headObject(HeadObjectRequest.builder()
                    .bucket(bucket)
                    .key(objectKey)
                    .build());
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return false;
            }
            throw new StorageException("Object storage lookup failed", e);
        }
    }

    @Override
    public void close() {
        client.close();
    }

    private String objectKey(String key) {
        String validKey = StorageKeyValidator.requireValid(key);
        return prefix.isEmpty() ? validKey : prefix + "/" + validKey;
    }

    private static String normalizePrefix(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        while (trimmed.startsWith("/")) trimmed = trimmed.substring(1);
        while (trimmed.endsWith("/")) trimmed = trimmed.substring(0, trimmed.length() - 1);
        if (trimmed.isEmpty()) return "";
        String[] segments = trimmed.split("/", -1);
        for (String segment : segments) {
            if (!segment.matches("[A-Za-z0-9_-]{1,128}")) {
                throw new StorageException("Invalid object storage prefix");
            }
        }
        return trimmed;
    }
}
