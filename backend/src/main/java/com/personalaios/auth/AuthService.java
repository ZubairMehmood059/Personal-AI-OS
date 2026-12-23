package com.personalaios.auth;

import com.personalaios.auth.dto.AuthDtos.*;
import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import com.personalaios.user.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {
    private static final String INVALID_CREDENTIALS_CODE = "INVALID_CREDENTIALS";
    private static final String INVALID_CREDENTIALS_MSG = "Invalid email or password";
    private static final String RATE_LIMITED_CODE = "RATE_LIMITED";
    private static final String GENERIC_RESET_MSG = "If an account exists for that email, password reset instructions will be sent.";
    private static final String GENERIC_VERIFY_MSG = "If an account exists for that email, verification instructions will be sent.";
    // Dummy bcrypt hash used to equalize login timing when the account does not exist.
    private static final String DUMMY_PASSWORD_HASH = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder(12)
            .encode("personal-ai-os-dummy-password");

    private final UserRepository users;
    private final UserSettingsRepository settingsRepo;
    private final RefreshTokenRepository refreshTokens;
    private final EmailVerificationTokenRepository emailTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;
    private final AuthThrottleService throttle;
    private final LoginGuardService loginGuard;
    private final AuthMailService mailService;
    private final TransactionTemplate newTx;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, UserSettingsRepository settingsRepo, RefreshTokenRepository refreshTokens,
                       EmailVerificationTokenRepository emailTokens, PasswordResetTokenRepository resetTokens,
                       PasswordEncoder passwordEncoder, JwtService jwtService, AppProperties props,
                       AuthThrottleService throttle, LoginGuardService loginGuard, AuthMailService mailService,
                       PlatformTransactionManager txManager) {
        this.users = users; this.settingsRepo = settingsRepo; this.refreshTokens = refreshTokens;
        this.emailTokens = emailTokens; this.resetTokens = resetTokens;
        this.passwordEncoder = passwordEncoder; this.jwtService = jwtService; this.props = props;
        this.throttle = throttle; this.loginGuard = loginGuard; this.mailService = mailService;
        this.newTx = new TransactionTemplate(txManager);
        this.newTx.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional
    public AuthResponse register(RegisterRequest req, String clientIp) {
        enforceRateLimit("register-ip", clientIp, props.authRateLimitRegisterPerIp());
        String email = normalizeEmail(req.email());
        enforceRateLimit("register-email", email, Math.max(3, props.authRateLimitRegisterPerIp()));

        if (users.existsByEmailIgnoreCase(email)) {
            // Existing contract keeps conflict; rate limiting prevents enumeration abuse.
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setEmailVerified(false);
        user.setProvider("LOCAL");
        user = users.save(user);
        UserSettings s = new UserSettings(); s.setUser(user); settingsRepo.save(s);

        // Do not fake delivery. Only send if SMTP is configured.
        if (mailService.deliveryConfigured()) {
            issueVerificationTokenAndSend(user);
        } else {
            // Store a token record is not useful without delivery; leave unverified.
            // User can request resend once SMTP is configured (returns 503 until then).
        }
        return issueSession(user);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse login(LoginRequest req, String clientIp) {
        enforceRateLimit("login-ip", clientIp, props.authRateLimitLoginPerIp());
        String email = normalizeEmail(req.email());
        String subjectHash = AuthThrottleService.hash("login:" + email);
        String ipSubjectHash = AuthThrottleService.hash("login:" + email + ":" + safeIp(clientIp));

        LoginGuardService.LoginGuardDecision guard = loginGuard.check(subjectHash, props.authLoginMaxFailures(), props.authLoginFailureWindowSeconds(), props.authLoginLockSeconds());
        if (!guard.allowed()) {
            throw rateLimited(guard.retryAfterSeconds());
        }
        LoginGuardService.LoginGuardDecision ipGuard = loginGuard.check(ipSubjectHash, props.authLoginMaxFailures(), props.authLoginFailureWindowSeconds(), props.authLoginLockSeconds());
        if (!ipGuard.allowed()) {
            throw rateLimited(ipGuard.retryAfterSeconds());
        }

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        String passwordHash = (user == null || user.getPasswordHash() == null) ? DUMMY_PASSWORD_HASH : user.getPasswordHash();
        boolean passwordMatches = passwordEncoder.matches(req.password(), passwordHash);
        if (user == null || user.getPasswordHash() == null || !passwordMatches) {
            loginGuard.recordFailure(subjectHash, props.authLoginMaxFailures(), props.authLoginFailureWindowSeconds(), props.authLoginLockSeconds());
            loginGuard.recordFailure(ipSubjectHash, props.authLoginMaxFailures(), props.authLoginFailureWindowSeconds(), props.authLoginLockSeconds());
            throw new ApiException(HttpStatus.UNAUTHORIZED, INVALID_CREDENTIALS_CODE, INVALID_CREDENTIALS_MSG);
        }
        loginGuard.recordSuccess(subjectHash);
        loginGuard.recordSuccess(ipSubjectHash);
        return issueSession(user);
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest req, String clientIp) {
        enforceRateLimit("refresh-ip", clientIp, props.authRateLimitRefreshPerIp());
        String hash = TokenHash.sha256(req.refreshToken());
        RefreshToken token = refreshTokens.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid"));

        if (token.getRevokedAt() != null) {
            // Reuse of a revoked/rotated token: revoke the whole family in an independent transaction.
            UUID familyId = token.getFamilyId();
            newTx.executeWithoutResult(status -> refreshTokens.revokeAllActiveByFamilyId(familyId, Instant.now()));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "SESSION_COMPROMISED", "Refresh token reuse was detected. Please sign in again.");
        }
        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is expired or revoked");
        }

        Instant now = Instant.now();
        String raw = newToken();
        String nextHash = TokenHash.sha256(raw);
        int revoked = refreshTokens.revokeIfActive(token.getId(), now, nextHash);
        if (revoked != 1) {
            // Concurrent rotation detected: treat as reuse and revoke family.
            UUID familyId = token.getFamilyId();
            newTx.executeWithoutResult(status -> refreshTokens.revokeAllActiveByFamilyId(familyId, Instant.now()));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "SESSION_COMPROMISED", "Refresh token reuse was detected. Please sign in again.");
        }

        RefreshToken next = newRefreshToken(token.getUser(), raw, token.getFamilyId());
        refreshTokens.save(next);
        return responseFor(token.getUser(), raw);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) return;
        refreshTokens.findByTokenHash(TokenHash.sha256(rawRefreshToken)).ifPresent(t -> {
            if (t.getRevokedAt() == null) {
                t.setRevokedAt(Instant.now());
                refreshTokens.save(t);
            }
        });
    }

    @Transactional(readOnly = true)
    public AuthUserResponse me(UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        return toUserResponse(user);
    }

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest req, String clientIp) {
        enforceRateLimit("forgot-ip", clientIp, props.authRateLimitForgotPerIp());
        String email = normalizeEmail(req.email());
        enforceRateLimit("forgot-email", email, Math.max(3, props.authRateLimitForgotPerIp()));

        if (!mailService.deliveryConfigured()) {
            // Explicit and non-enumerating: delivery is unavailable for anyone.
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_DELIVERY_NOT_CONFIGURED",
                    "Email delivery is not configured. Set MAIL_HOST/MAIL_* settings to enable password reset emails.");
        }

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        if (user != null) {
            String raw = newToken();
            PasswordResetToken t = new PasswordResetToken();
            t.setUser(user); t.setTokenHash(TokenHash.sha256(raw)); t.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
            resetTokens.save(t);
            mailService.sendPasswordResetEmail(user.getEmail(), raw);
        }
        return new MessageResponse(GENERIC_RESET_MSG);
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req, String clientIp) {
        enforceRateLimit("reset-ip", clientIp, props.authRateLimitResetPerIp());
        PasswordResetToken t = resetTokens.findByTokenHash(TokenHash.sha256(req.token()))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN", "Reset token is invalid"));
        if (t.getUsedAt() != null || t.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN", "Reset token is expired or already used");
        }
        User user = t.getUser();
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        users.save(user);
        t.setUsedAt(Instant.now());
        resetTokens.save(t);
        // Revoke all refresh sessions after password reset.
        refreshTokens.revokeAllActiveByUserId(user.getId(), Instant.now());
        return new MessageResponse("Password updated successfully. Please sign in again.");
    }

    @Transactional
    public MessageResponse verifyEmail(VerifyEmailRequest req, String clientIp) {
        enforceRateLimit("verify-ip", clientIp, props.authRateLimitVerifyPerIp());
        EmailVerificationToken t = emailTokens.findByTokenHash(TokenHash.sha256(req.token()))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN", "Verification token is invalid"));
        if (t.getUsedAt() != null || t.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN", "Verification token is expired or already used");
        }
        User user = t.getUser();
        user.setEmailVerified(true);
        users.save(user);
        t.setUsedAt(Instant.now());
        emailTokens.save(t);
        return new MessageResponse("Email verified.");
    }

    @Transactional
    public MessageResponse resendVerification(ForgotPasswordRequest req, String clientIp) {
        enforceRateLimit("resend-verify-ip", clientIp, props.authRateLimitVerifyPerIp());
        String email = normalizeEmail(req.email());
        enforceRateLimit("resend-verify-email", email, Math.max(3, props.authRateLimitVerifyPerIp()));

        if (!mailService.deliveryConfigured()) {
            // Explicit and non-enumerating: delivery is unavailable for anyone.
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_DELIVERY_NOT_CONFIGURED",
                    "Email delivery is not configured. Set MAIL_HOST/MAIL_* settings to enable verification emails.");
        }

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        if (user != null && !user.isEmailVerified()) {
            issueVerificationTokenAndSend(user);
        }
        // Neutral response prevents account enumeration.
        return new MessageResponse(GENERIC_VERIFY_MSG);
    }

    @Transactional
    public AuthResponse googleSignIn(GoogleAuthRequest req, String clientIp) {
        enforceRateLimit("google-ip", clientIp, props.authRateLimitLoginPerIp());
        // Explicitly disabled until real server-side Google ID token verification is implemented.
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GOOGLE_AUTH_DISABLED",
                "Google sign-in is currently unavailable. Use email and password.");
    }

    private void issueVerificationTokenAndSend(User user) {
        String raw = newToken();
        EmailVerificationToken t = new EmailVerificationToken();
        t.setUser(user); t.setTokenHash(TokenHash.sha256(raw)); t.setExpiresAt(Instant.now().plus(24, ChronoUnit.HOURS));
        emailTokens.save(t);
        mailService.sendVerificationEmail(user.getEmail(), raw);
    }

    private AuthResponse issueSession(User user) {
        String rawRefresh = newToken();
        RefreshToken rt = newRefreshToken(user, rawRefresh, UUID.randomUUID());
        refreshTokens.save(rt);
        return responseFor(user, rawRefresh);
    }

    private RefreshToken newRefreshToken(User user, String raw, UUID familyId) {
        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setFamilyId(familyId);
        rt.setTokenHash(TokenHash.sha256(raw));
        long days = props.refreshTokenDays() <= 0 ? 30 : props.refreshTokenDays();
        rt.setExpiresAt(Instant.now().plus(days, ChronoUnit.DAYS));
        return rt;
    }

    private AuthResponse responseFor(User user, String rawRefresh) {
        String access = jwtService.generateAccessToken(user.getId(), user.getEmail());
        return new AuthResponse(access, rawRefresh, jwtService.getAccessTokenSeconds(), toUserResponse(user));
    }

    private AuthUserResponse toUserResponse(User user) {
        return new AuthUserResponse(user.getId().toString(), user.getEmail(), user.getFullName(), user.isEmailVerified());
    }

    private String newToken() {
        byte[] bytes = new byte[48];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void enforceRateLimit(String bucket, String key, int limit) {
        if (!props.authRateLimitEnabled()) return;
        AuthThrottleService.ThrottleDecision decision = throttle.check(bucket, safeIp(key), limit, props.authRateLimitWindowSeconds());
        if (!decision.allowed()) {
            throw rateLimited(decision.retryAfterSeconds());
        }
    }

    private ApiException rateLimited(long retryAfterSeconds) {
        ApiException ex = new ApiException(HttpStatus.TOO_MANY_REQUESTS, RATE_LIMITED_CODE,
                "Too many requests. Please try again later.");
        ex.setRetryAfterSeconds(Math.max(1, retryAfterSeconds));
        return ex;
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String safeIp(String ip) {
        if (ip == null || ip.isBlank()) return "unknown";
        return ip.trim();
    }
}
