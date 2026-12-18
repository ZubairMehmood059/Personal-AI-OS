package com.personalaios.user;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_settings")
public class UserSettings {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "assistant_tone", nullable = false, length = 30)
    private String assistantTone = "concise";

    @Column(name = "assistant_auto_confirm_low_risk", nullable = false)
    private boolean assistantAutoConfirmLowRisk = false;

    @Column(name = "theme_mode", nullable = false, length = 20)
    private String themeMode = "system";

    @Column(name = "glass_intensity", nullable = false)
    private int glassIntensity = 65;

    @Column(name = "onboarding_completed", nullable = false)
    private boolean onboardingCompleted = false;

    @Column(name = "selected_pillars", length = 200)
    private String selectedPillars = "academic,budget,internship";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist @PreUpdate void touch() { updatedAt = Instant.now(); }

    public UUID getUserId(){return userId;} public void setUserId(UUID userId){this.userId=userId;}
    public User getUser(){return user;} public void setUser(User user){this.user=user;}
    public String getAssistantTone(){return assistantTone;} public void setAssistantTone(String assistantTone){this.assistantTone=assistantTone;}
    public boolean isAssistantAutoConfirmLowRisk(){return assistantAutoConfirmLowRisk;} public void setAssistantAutoConfirmLowRisk(boolean v){this.assistantAutoConfirmLowRisk=v;}
    public String getThemeMode(){return themeMode;} public void setThemeMode(String themeMode){this.themeMode=themeMode;}
    public int getGlassIntensity(){return glassIntensity;} public void setGlassIntensity(int glassIntensity){this.glassIntensity=glassIntensity;}
    public boolean isOnboardingCompleted(){return onboardingCompleted;} public void setOnboardingCompleted(boolean v){this.onboardingCompleted=v;}
    public String getSelectedPillars(){return selectedPillars;} public void setSelectedPillars(String selectedPillars){this.selectedPillars=selectedPillars;}
}
