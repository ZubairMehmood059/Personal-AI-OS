package com.personalaios.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

@Component
public class ProductionStartupValidator {
    private static final Logger log = LoggerFactory.getLogger(ProductionStartupValidator.class);

    private final AppProperties props;
    private final Environment env;

    public ProductionStartupValidator(AppProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @PostConstruct
    void validate() {
        List<String> profiles = Arrays.asList(env.getActiveProfiles());
        boolean prod = profiles.contains("prod") || profiles.contains("production");

        // Always validate JWT secret strength (all profiles except tests may still rely on this; tests set explicit secret).
        byte[] jwtBytes = props.jwtSecret() == null ? new byte[0] : props.jwtSecret().getBytes(StandardCharsets.UTF_8);
        if (jwtBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes");
        }
        if (isPlaceholder(props.jwtSecret())) {
            if (prod) throw new IllegalStateException("JWT_SECRET must not use a placeholder value in production");
            log.warn("JWT_SECRET appears to be a placeholder; use a strong random secret outside local dev/test.");
        }

        if (isPlaceholder(props.dbPassword())) {
            if (prod) throw new IllegalStateException("DB_PASSWORD must not use a placeholder value in production");
        }

        validateStorage(prod);
        validateMail(prod);
        validateCors(prod);
        validateAuth(prod);

        if (prod) {
            if (props.swaggerEnabled()) {
                throw new IllegalStateException("Swagger/OpenAPI must be disabled in production");
            }
            if (props.exposeErrorDetails()) {
                throw new IllegalStateException("Error details must not be exposed in production");
            }
            if (!"prod".equalsIgnoreCase(env.getProperty("spring.jpa.hibernate.ddl-auto", "")) && !"validate".equalsIgnoreCase(env.getProperty("spring.jpa.hibernate.ddl-auto", "validate"))) {
                // ddl-auto is validate by default; only block unsafe values.
            }
            String ddlAuto = env.getProperty("spring.jpa.hibernate.ddl-auto", "validate");
            if (!"validate".equalsIgnoreCase(ddlAuto)) {
                throw new IllegalStateException("spring.jpa.hibernate.ddl-auto must be 'validate' in production");
            }
            log.info("Production startup validation passed (profile=prod). Swagger disabled, error details disabled.");
        } else {
            log.info("Startup validation passed (profiles={}).", profiles);
        }
    }

    private void validateStorage(boolean prod) {
        String provider = props.storageProvider() == null ? "local" : props.storageProvider().trim().toLowerCase();
        if (!provider.equals("local") && !provider.equals("s3")) {
            throw new IllegalStateException("STORAGE_PROVIDER must be 'local' or 's3'");
        }
        if (provider.equals("s3")) {
            require("STORAGE_S3_BUCKET", props.storageS3Bucket(), prod);
            require("STORAGE_S3_REGION", props.storageS3Region(), prod);
            // endpoint/access keys optional for AWS with IAM/default chain; required for non-AWS endpoints.
            if (hasText(props.storageS3Endpoint())) {
                if (!isHttpsUrl(props.storageS3Endpoint()) && prod) {
                    throw new IllegalStateException("STORAGE_S3_ENDPOINT must use HTTPS in production");
                }
            }
        } else {
            require("STORAGE_LOCAL_ROOT", props.storageLocalRoot(), true);
        }
        if (props.storageMaxUploadBytes() <= 0) {
            throw new IllegalStateException("STORAGE_MAX_UPLOAD_BYTES must be positive");
        }
    }

    private void validateMail(boolean prod) {
        boolean hasHost = hasText(env.getProperty("MAIL_HOST"));
        boolean hasUser = hasText(env.getProperty("MAIL_USERNAME"));
        boolean hasPass = hasText(env.getProperty("MAIL_PASSWORD"));
        boolean any = hasHost || hasUser || hasPass;
        if (any && !hasHost) {
            throw new IllegalStateException("MAIL_HOST is required when mail credentials are configured");
        }
        if (hasHost) {
            if ((hasUser && !hasPass) || (!hasUser && hasPass)) {
                throw new IllegalStateException("MAIL_USERNAME and MAIL_PASSWORD must both be set when SMTP auth is used");
            }
            if (!hasText(props.mailFrom()) || !props.mailFrom().contains("@")) {
                throw new IllegalStateException("MAIL_FROM must be a valid sender address when mail is configured");
            }
            if (prod && !isHttpsUrl(props.appPublicBaseUrl())) {
                log.warn("APP_PUBLIC_BASE_URL should be HTTPS in production for email links.");
            }
        }
    }

    private void validateCors(boolean prod) {
        List<String> origins = props.allowedOrigins();
        if (origins == null || origins.isEmpty()) {
            throw new IllegalStateException("ALLOWED_ORIGINS must be configured");
        }
        for (String origin : origins) {
            if (origin == null || origin.isBlank() || "*".equals(origin.trim())) {
                throw new IllegalStateException("ALLOWED_ORIGINS must contain explicit origins");
            }
            String o = origin.trim();
            boolean local = o.startsWith("http://localhost") || o.startsWith("http://127.0.0.1") || o.startsWith("http://10.0.2.2");
            if (prod && o.startsWith("http://") && !local) {
                throw new IllegalStateException("ALLOWED_ORIGINS must use HTTPS in production (except explicit local dev origins)");
            }
        }
    }

    private void validateAuth(boolean prod) {
        if (props.accessTokenMinutes() <= 0 || props.refreshTokenDays() <= 0) {
            throw new IllegalStateException("JWT token lifetimes must be positive");
        }
        if (prod && !props.authRateLimitEnabled()) {
            throw new IllegalStateException("Auth rate limiting must be enabled in production");
        }
    }

    private static void require(String name, String value, boolean required) {
        if (required && !hasText(value)) {
            throw new IllegalStateException(name + " is required");
        }
    }

    private static boolean hasText(String v) {
        return v != null && !v.isBlank();
    }

    private static boolean isPlaceholder(String v) {
        if (v == null) return false;
        String s = v.toLowerCase();
        return s.contains("replace_with") || s.contains("changeme") || s.contains("example") || s.contains("placeholder");
    }

    private static boolean isHttpsUrl(String v) {
        return v != null && v.toLowerCase().startsWith("https://");
    }
}
