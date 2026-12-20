package com.personalaios.auth;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

@Service
public class LoginGuardService {

    public record LoginGuardDecision(boolean allowed, long retryAfterSeconds) {}

    private final JdbcTemplate jdbc;

    public LoginGuardService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public LoginGuardDecision check(String subjectHash, int maxFailures, int windowSeconds, int lockSeconds) {
        Instant now = Instant.now();
        var rows = jdbc.query(
                "SELECT failed_count, window_started_at, locked_until FROM auth_login_guards WHERE subject_hash = ? FOR UPDATE",
                (rs, i) -> new Object[]{rs.getInt("failed_count"), rs.getTimestamp("window_started_at").toInstant(), rs.getTimestamp("locked_until") == null ? null : rs.getTimestamp("locked_until").toInstant()},
                subjectHash);
        if (rows.isEmpty()) return new LoginGuardDecision(true, 0);
        Object[] row = rows.get(0);
        int failed = (Integer) row[0];
        Instant windowStarted = (Instant) row[1];
        Instant lockedUntil = (Instant) row[2];

        if (lockedUntil != null && lockedUntil.isAfter(now)) {
            return new LoginGuardDecision(false, Math.max(1, lockedUntil.getEpochSecond() - now.getEpochSecond()));
        }
        // Expired lock/window resets naturally (no permanent lockout).
        if (windowStarted.plusSeconds(windowSeconds).isBefore(now)) {
            return new LoginGuardDecision(true, 0);
        }
        if (failed >= maxFailures && lockedUntil != null && !lockedUntil.isAfter(now)) {
            return new LoginGuardDecision(true, 0);
        }
        return new LoginGuardDecision(true, 0);
    }

    @Transactional
    public void recordFailure(String subjectHash, int maxFailures, int windowSeconds, int lockSeconds) {
        Instant now = Instant.now();
        // Ensure row exists.
        jdbc.update(
                "INSERT INTO auth_login_guards (id, subject_hash, failed_count, window_started_at, created_at, updated_at) " +
                        "VALUES (?, ?, 0, ?, NOW(), NOW()) ON CONFLICT (subject_hash) DO NOTHING",
                UUID.randomUUID(), subjectHash, Timestamp.from(now));

        var rows = jdbc.query(
                "SELECT failed_count, window_started_at, locked_until FROM auth_login_guards WHERE subject_hash = ? FOR UPDATE",
                (rs, i) -> new Object[]{rs.getInt("failed_count"), rs.getTimestamp("window_started_at").toInstant(), rs.getTimestamp("locked_until") == null ? null : rs.getTimestamp("locked_until").toInstant()},
                subjectHash);
        if (rows.isEmpty()) return;
        Object[] row = rows.get(0);
        int failed = (Integer) row[0];
        Instant windowStarted = (Instant) row[1];
        Instant lockedUntil = (Instant) row[2];

        // Reset window if expired.
        if (windowStarted.plusSeconds(windowSeconds).isBefore(now) || (lockedUntil != null && !lockedUntil.isAfter(now) && failed >= maxFailures)) {
            failed = 0;
            windowStarted = now;
            lockedUntil = null;
        }

        failed += 1;
        Instant newLockedUntil = lockedUntil;
        if (failed >= maxFailures) {
            newLockedUntil = now.plusSeconds(lockSeconds);
        }
        jdbc.update(
                "UPDATE auth_login_guards SET failed_count = ?, window_started_at = ?, locked_until = ?, last_failed_at = ?, updated_at = NOW() WHERE subject_hash = ?",
                failed, Timestamp.from(windowStarted), newLockedUntil == null ? null : Timestamp.from(newLockedUntil), Timestamp.from(now), subjectHash);
    }

    @Transactional
    public void recordSuccess(String subjectHash) {
        jdbc.update(
                "UPDATE auth_login_guards SET failed_count = 0, window_started_at = NOW(), locked_until = NULL, last_failed_at = NULL, updated_at = NOW() WHERE subject_hash = ?",
                subjectHash);
    }
}
