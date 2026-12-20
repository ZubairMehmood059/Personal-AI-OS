package com.personalaios.auth;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class AuthThrottleService {

    public record ThrottleDecision(boolean allowed, long retryAfterSeconds, int remaining) {}

    private final JdbcTemplate jdbc;

    public AuthThrottleService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Atomic fixed-window counter. Safe for concurrent requests and multi-instance deployments
     * sharing the same PostgreSQL database.
     */
    @Transactional
    public ThrottleDecision check(String bucketName, String rawKey, int limit, int windowSeconds) {
        if (limit <= 0 || windowSeconds <= 0) return new ThrottleDecision(true, 0, Integer.MAX_VALUE);
        String keyHash = hash(bucketName + ":" + rawKey);
        Instant now = Instant.now();
        long epoch = now.getEpochSecond();
        long windowStartEpoch = epoch - (epoch % windowSeconds);
        Instant windowStart = Instant.ofEpochSecond(windowStartEpoch);
        Instant expiresAt = windowStart.plusSeconds(windowSeconds * 2L);

        // Atomic upsert increments count and returns the new value.
        Integer count = jdbc.queryForObject(
                "INSERT INTO auth_throttle_counters " +
                        "(id, bucket_name, key_hash, window_start, window_seconds, count, expires_at, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, 1, ?, NOW(), NOW()) " +
                        "ON CONFLICT (bucket_name, key_hash, window_start) " +
                        "DO UPDATE SET count = auth_throttle_counters.count + 1, updated_at = NOW(), expires_at = EXCLUDED.expires_at " +
                        "RETURNING count",
                Integer.class,
                UUID.randomUUID(), bucketName, keyHash, Timestamp.from(windowStart), windowSeconds, Timestamp.from(expiresAt));

        int current = count == null ? 1 : count;
        int remaining = Math.max(0, limit - current);
        long retryAfter = Math.max(1, (windowStartEpoch + windowSeconds) - epoch);
        return new ThrottleDecision(current <= limit, retryAfter, remaining);
    }

    @Transactional
    public void cleanupExpired() {
        jdbc.update("DELETE FROM auth_throttle_counters WHERE expires_at < NOW()");
    }

    public static String hash(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest((value == null ? "" : value).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
