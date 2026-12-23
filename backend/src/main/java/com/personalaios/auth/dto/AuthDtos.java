package com.personalaios.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotBlank @Size(max = 200) String fullName) {}

    public record LoginRequest(
            @Email @NotBlank @Size(max = 320) String email,
            @NotBlank @Size(max = 128) String password) {}

    public record RefreshRequest(@NotBlank @Size(max = 512) String refreshToken) {}

    public record ForgotPasswordRequest(@Email @NotBlank @Size(max = 320) String email) {}

    public record ResetPasswordRequest(
            @NotBlank @Size(max = 512) String token,
            @NotBlank @Size(min = 8, max = 128) String newPassword) {}

    public record GoogleAuthRequest(@NotBlank @Size(max = 4096) String idToken) {}

    public record VerifyEmailRequest(@NotBlank @Size(max = 512) String token) {}

    public record AuthUserResponse(String id, String email, String displayName, boolean emailVerified) {}
    public record AuthResponse(String accessToken, String refreshToken, long accessTokenExpiresInSeconds, AuthUserResponse user) {}
    public record MessageResponse(String message) {}
}
