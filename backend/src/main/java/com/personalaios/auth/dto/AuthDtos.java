package com.personalaios.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(@Email @NotBlank String email, @NotBlank @Size(min=8,max=128) String password, @NotBlank @Size(max=200) String fullName) {}
    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}
    public record ForgotPasswordRequest(@Email @NotBlank String email) {}
    public record ResetPasswordRequest(@NotBlank String token, @NotBlank @Size(min=8,max=128) String newPassword) {}
    public record GoogleAuthRequest(@NotBlank String idToken) {}
    public record VerifyEmailRequest(@NotBlank String token) {}
    public record AuthUserResponse(String id, String email, String displayName, boolean emailVerified) {}
    public record AuthResponse(String accessToken, String refreshToken, long accessTokenExpiresInSeconds, AuthUserResponse user) {}
    public record MessageResponse(String message) {}
}
