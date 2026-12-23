package com.personalaios.user;

import com.personalaios.auth.CurrentUser;
import com.personalaios.auth.dto.AuthDtos.AuthUserResponse;
import com.personalaios.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {
    private final UserRepository users;
    private final UserSettingsRepository settings;
    public UserController(UserRepository users, UserSettingsRepository settings) { this.users = users; this.settings = settings; }

    public record UpdateProfileRequest(@NotBlank @Size(max=200) String fullName) {}
    public record UserSettingsResponse(String assistantTone, boolean assistantAutoConfirmLowRisk, String themeMode, int glassIntensity, boolean onboardingCompleted, String selectedPillars) {}
    public record UpdateSettingsRequest(
            @Size(max = 30) @Pattern(regexp = "^(?i)(concise|balanced|detailed)$") String assistantTone,
            Boolean assistantAutoConfirmLowRisk,
            @Size(max = 20) @Pattern(regexp = "^(?i)(system|light|dark)$") String themeMode,
            @Min(0) @Max(100) Integer glassIntensity,
            Boolean onboardingCompleted,
            @Size(max = 200) @Pattern(regexp = "^[A-Za-z0-9,_-]*$") String selectedPillars) {}

    @GetMapping("/me")
    public AuthUserResponse me(@AuthenticationPrincipal CurrentUser currentUser) {
        User user = users.findById(currentUser.id()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        return new AuthUserResponse(user.getId().toString(), user.getEmail(), user.getFullName(), user.isEmailVerified());
    }

    @PatchMapping("/me")
    public AuthUserResponse updateMe(@AuthenticationPrincipal CurrentUser currentUser, @Valid @RequestBody UpdateProfileRequest req) {
        User user = users.findById(currentUser.id()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        user.setFullName(req.fullName().trim());
        users.save(user);
        return new AuthUserResponse(user.getId().toString(), user.getEmail(), user.getFullName(), user.isEmailVerified());
    }

    @GetMapping("/me/settings")
    public UserSettingsResponse getSettings(@AuthenticationPrincipal CurrentUser currentUser) {
        UserSettings s = settings.findById(currentUser.id()).orElseGet(() -> defaultSettings(currentUser.id()));
        return toResponse(s);
    }

    @PutMapping("/me/settings")
    public UserSettingsResponse updateSettings(@AuthenticationPrincipal CurrentUser currentUser, @Valid @RequestBody UpdateSettingsRequest req) {
        User user = users.findById(currentUser.id()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        UserSettings s = settings.findById(currentUser.id()).orElseGet(() -> { UserSettings ns = new UserSettings(); ns.setUser(user); return ns; });
        if (req.assistantTone() != null) s.setAssistantTone(req.assistantTone());
        if (req.assistantAutoConfirmLowRisk() != null) s.setAssistantAutoConfirmLowRisk(req.assistantAutoConfirmLowRisk());
        if (req.themeMode() != null) s.setThemeMode(req.themeMode());
        if (req.glassIntensity() != null) s.setGlassIntensity(Math.max(0, Math.min(100, req.glassIntensity())));
        if (req.onboardingCompleted() != null) s.setOnboardingCompleted(req.onboardingCompleted());
        if (req.selectedPillars() != null) s.setSelectedPillars(req.selectedPillars());
        settings.save(s);
        return toResponse(s);
    }

    private UserSettings defaultSettings(java.util.UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        UserSettings s = new UserSettings(); s.setUser(user); return settings.save(s);
    }

    private UserSettingsResponse toResponse(UserSettings s) {
        return new UserSettingsResponse(s.getAssistantTone(), s.isAssistantAutoConfirmLowRisk(), s.getThemeMode(), s.getGlassIntensity(), s.isOnboardingCompleted(), s.getSelectedPillars());
    }
}
