package com.personalaios.storage;

import com.personalaios.config.AppProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;
import software.amazon.awssdk.services.s3.S3Configuration;

import java.net.URI;
import java.nio.file.Path;

@Configuration
public class StorageConfiguration {

    @Bean
    public StorageProvider storageProvider(AppProperties props) {
        if (props.storageMaxUploadBytes() <= 0) {
            throw new IllegalStateException("STORAGE_MAX_UPLOAD_BYTES must be positive");
        }
        String provider = props.storageProvider() == null ? "local" : props.storageProvider().trim().toLowerCase();
        return switch (provider) {
            case "local" -> new LocalFileStorage(localRoot(props.storageLocalRoot()));
            case "s3" -> s3Storage(props);
            default -> throw new IllegalStateException("Unsupported STORAGE_PROVIDER: " + provider);
        };
    }

    private static Path localRoot(String configured) {
        if (configured == null || configured.isBlank()) {
            throw new IllegalStateException("STORAGE_LOCAL_ROOT is required when STORAGE_PROVIDER=local");
        }
        return Path.of(configured.trim());
    }

    private static StorageProvider s3Storage(AppProperties props) {
        String region = trimToEmpty(props.storageS3Region());
        String bucket = trimToEmpty(props.storageS3Bucket());
        if (region.isEmpty() || bucket.isEmpty()) {
            throw new IllegalStateException("STORAGE_S3_REGION and STORAGE_S3_BUCKET are required when STORAGE_PROVIDER=s3");
        }

        S3ClientBuilder builder = S3Client.builder()
                .region(Region.of(region))
                .credentialsProvider(credentials(props))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(props.storageS3PathStyle())
                        .build());

        String endpoint = trimToEmpty(props.storageS3Endpoint());
        if (!endpoint.isEmpty()) {
            builder.endpointOverride(URI.create(endpoint));
        }

        return new S3ObjectStorage(builder.build(), bucket, props.storageS3Prefix());
    }

    private static AwsCredentialsProvider credentials(AppProperties props) {
        String accessKey = trimToEmpty(props.storageS3AccessKey());
        String secretKey = trimToEmpty(props.storageS3SecretKey());
        if (accessKey.isEmpty() && secretKey.isEmpty()) {
            return DefaultCredentialsProvider.create();
        }
        if (accessKey.isEmpty() || secretKey.isEmpty()) {
            throw new IllegalStateException("STORAGE_S3_ACCESS_KEY and STORAGE_S3_SECRET_KEY must be configured together");
        }
        return StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey));
    }

    private static String trimToEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
