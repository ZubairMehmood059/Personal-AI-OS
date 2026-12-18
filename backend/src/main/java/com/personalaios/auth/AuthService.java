package com.personalaios.auth;

import com.personalaios.auth.dto.AuthDtos.*;
import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import com.personalaios.user.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository users;
    private final UserSettingsRepository settingsRepo;
    private final RefreshTokenRepository refreshTokens;
    private final EmailVerificationTokenRepository emailTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, UserSettingsRepository settingsRepo, RefreshTokenRepository refreshTokens,
                       EmailVerificationTokenRepository emailTokens, PasswordResetTokenRepository resetTokens,
                       PasswordEncoder passwordEncoder, JwtService jwtService, AppProperties props) {
        this.users = users; this.settingsRepo = settingsRepo; this.refreshTokens = refreshTokens;
        this.emailTokens = emailTokens; this.resetTokens = resetTokens;
        this.passwordEncoder = passwordEncoder; this.jwtService = jwtService; this.props = props;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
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
        // create email verification token (delivery depends on mail config; token is real)
        createEmailVerificationToken(user);
        return issueSession(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password"));
        if (user.getPasswordHash() == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
        }
        return issueSession(user);
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest req) {
        String hash = TokenHash.sha256(req.refreshToken());
        RefreshToken token = refreshTokens.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid"));
        if (!token.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is expired or revoked");
        }
        token.setRevokedAt(Instant.now());
        String raw = newToken();
        token.setReplacedByTokenHash(TokenHash.sha256(raw));
        refreshTokens.save(token);
        RefreshToken next = newRefreshToken(token.getUser(), raw);
        refreshTokens.save(next);
        return responseFor(token.getUser(), raw);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) return;
        refreshTokens.findByTokenHash(TokenHash.sha256(rawRefreshToken)).ifPresent(t -> {
            t.setRevokedAt(Instant.now());
            refreshTokens.save(t);
        });
    }

    @Transactional(readOnly = true)
    public AuthUserResponse me(UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        return toUserResponse(user);
    }

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest req) {
        String email = req.email().trim().toLowerCase();
        users.findByEmailIgnoreCase(email).ifPresent(user -> {
            String raw = newToken();
            PasswordResetToken t = new PasswordResetToken();
            t.setUser(user); t.setTokenHash(TokenHash.sha256(raw)); t.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
            resetTokens.save(t);
            // Email delivery is BLOCKED if mail not configured. Token is persisted for real flow; caller sees generic message.
        });
        return new MessageResponse("If the account exists, a password reset token was created. Email delivery requires MAIL_* configuration.");
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req) {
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
        return new MessageResponse("Password updated successfully.");
    }

    @Transactional
    public MessageResponse verifyEmail(VerifyEmailRequest req) {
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
    public AuthResponse googleSignIn(GoogleAuthRequest req) {
        if (props.googleClientId() == null || props.googleClientId().isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GOOGLE_AUTH_NOT_CONFIGURED", "Google Sign-In is not configured (missing GOOGLE_CLIENT_ID). No fake authentication was performed.");
        }
        // Real token verification requires Google verifier dependency/network; do not trust client-supplied identity.
        throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "GOOGLE_AUTH_VERIFICATION_NOT_IMPLEMENTED", "Google token verification is not implemented in this build. Configure GOOGLE_CLIENT_ID and complete server-side token verification before use.");
    }

    private AuthResponse issueSession(User user) {
        String rawRefresh = newToken();
        RefreshToken rt = newRefreshToken(user, rawRefresh);
        refreshTokens.save(rt);
        return responseFor(user, rawRefresh);
    }

    private RefreshToken newRefreshToken(User user, String raw) {
        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setTokenHash(TokenHash.sha256(raw));
        long days = props.refreshTokenDays() <= 0 ? 30 : props.refreshTokenDays();
        rt.setExpiresAt(Instant.now().plus(days, ChronoUnit.DAYS));
        return rt;
    }

    private void createEmailVerificationToken(User user) {
        String raw = newToken();
        EmailVerificationToken t = new EmailVerificationToken();
        t.setUser(user); t.setTokenHash(TokenHash.sha256(raw)); t.setExpiresAt(Instant.now().plus(24, ChronoUnit.HOURS));
        emailTokens.save(t);
        // Delivery requires configured mail provider; we intentionally do not simulate delivery.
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
}
