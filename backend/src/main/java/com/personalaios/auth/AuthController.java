package com.personalaios.auth;

import com.personalaios.auth.dto.AuthDtos.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;
    public AuthController(AuthService authService) { this.authService = authService; }

    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) { return authService.register(request, clientIp(http)); }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) { return authService.login(request, clientIp(http)); }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request, HttpServletRequest http) { return authService.refresh(request, clientIp(http)); }

    @PostMapping("/logout")
    public MessageResponse logout(@Valid @RequestBody(required = false) RefreshRequest request) {
        authService.logout(request == null ? null : request.refreshToken());
        return new MessageResponse("Logged out.");
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest request, HttpServletRequest http) { return authService.forgotPassword(request, clientIp(http)); }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request, HttpServletRequest http) { return authService.resetPassword(request, clientIp(http)); }

    @PostMapping("/verify-email")
    public MessageResponse verifyEmail(@Valid @RequestBody VerifyEmailRequest request, HttpServletRequest http) { return authService.verifyEmail(request, clientIp(http)); }

    @PostMapping("/resend-verification")
    public MessageResponse resendVerification(@Valid @RequestBody ForgotPasswordRequest request, HttpServletRequest http) { return authService.resendVerification(request, clientIp(http)); }

    @PostMapping("/google")
    public AuthResponse google(@Valid @RequestBody GoogleAuthRequest request, HttpServletRequest http) { return authService.googleSignIn(request, clientIp(http)); }

    private String clientIp(HttpServletRequest request) {
        // In the prod profile, Tomcat's RemoteIpValve resolves X-Forwarded-For only when
        // the direct peer is a trusted proxy (server.tomcat.remoteip.internal-proxies).
        // Otherwise this is the direct socket address.
        String ip = request.getRemoteAddr();
        return (ip == null || ip.isBlank()) ? "unknown" : ip.trim();
    }
}
