package com.personalaios.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Application configuration. Required values fail fast at startup.
 * External provider credentials are optional unless the related feature is used.
 */
@Validated
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        @NotBlank(message = "DB_URL environment variable is required")
        String dbUrl,

        @NotBlank(message = "DB_USERNAME environment variable is required")
        String dbUsername,

        @NotBlank(message = "DB_PASSWORD environment variable is required")
        String dbPassword,

        @NotEmpty(message = "ALLOWED_ORIGINS environment variable is required")
        List<String> allowedOrigins,

        @NotBlank(message = "JWT_SECRET environment variable is required")
        String jwtSecret,

        String jwtIssuer,
        long accessTokenMinutes,
        long refreshTokenDays,
        String googleClientId,
        String aiProvider,
        String aiApiKey,
        String aiModel,
        String aiBaseUrl,
        String mailFrom,
        String appPublicBaseUrl,

        String storageProvider,
        String storageLocalRoot,
        long storageMaxUploadBytes,
        String storageS3Endpoint,
        String storageS3Region,
        String storageS3Bucket,
        String storageS3Prefix,
        String storageS3AccessKey,
        String storageS3SecretKey,
        boolean storageS3PathStyle,

        boolean authRateLimitEnabled,
        int authLoginMaxFailures,
        int authLoginFailureWindowSeconds,
        int authLoginLockSeconds,
        int authRateLimitLoginPerIp,
        int authRateLimitRegisterPerIp,
        int authRateLimitForgotPerIp,
        int authRateLimitResetPerIp,
        int authRateLimitVerifyPerIp,
        int authRateLimitRefreshPerIp,
        int authRateLimitWindowSeconds,
        boolean swaggerEnabled,
        boolean exposeErrorDetails
) {
}
