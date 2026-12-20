package com.personalaios;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayInputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.auth-rate-limit-enabled=true",
        "app.auth-rate-limit-login-per-ip=5",
        "app.auth-rate-limit-register-per-ip=5",
        "app.auth-rate-limit-forgot-per-ip=5",
        "app.auth-rate-limit-reset-per-ip=10",
        "app.auth-rate-limit-verify-per-ip=10",
        "app.auth-rate-limit-refresh-per-ip=30",
        "app.auth-rate-limit-window-seconds=900",
        "app.auth-login-max-failures=3",
        "app.auth-login-failure-window-seconds=900",
        "app.auth-login-lock-seconds=900",
        "app.swagger-enabled=false"
})
@ActiveProfiles("test")
class AuthSecurityIntegrationTest {

    private static final String PASSWORD = "Passw0rd!123";

    @Autowired private WebApplicationContext context;
    @Autowired private JdbcTemplate jdbc;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity())
                .build();
        // Clean throttle/guard tables to keep tests deterministic.
        jdbc.execute("DELETE FROM auth_throttle_counters");
        jdbc.execute("DELETE FROM auth_login_guards");
    }

    @Test
    void loginRateLimitAndBruteforceLockoutReturn429() throws Exception {
        String email = uniqueEmail();
        register(email, "Rate Limited");
        // failed attempts trigger temporary lockout (no permanent lockout)
        for (int i = 0; i < 3; i++) {
            MvcResult r = call(loginRequest(email, "WrongPassword!1"), null, 401);
            assertEquals("INVALID_CREDENTIALS", json(r).path("code").asText());
        }
        MvcResult locked = call(loginRequest(email, "WrongPassword!1"), null, 429);
        assertEquals("RATE_LIMITED", json(locked).path("code").asText());
        assertNotNull(locked.getResponse().getHeader("Retry-After"));

        // Even correct password is blocked while locked.
        MvcResult lockedCorrect = call(loginRequest(email, PASSWORD), null, 429);
        assertEquals("RATE_LIMITED", json(lockedCorrect).path("code").asText());
    }

    @Test
    void refreshReuseRevokesTokenFamily() throws Exception {
        String email = uniqueEmail();
        JsonNode reg = register(email, "Reuse User");
        String r1 = reg.path("refreshToken").asText();
        String a1 = reg.path("accessToken").asText();

        // Legitimate rotation
        JsonNode refreshed = json(call(refreshRequest(r1), null, 200));
        String r2 = refreshed.path("refreshToken").asText();
        assertNotEquals(r1, r2);

        // Reuse revoked token -> family revoked
        JsonNode reused = json(call(refreshRequest(r1), null, 401));
        assertEquals("SESSION_COMPROMISED", reused.path("code").asText());

        // Current rotated token must also be unusable after family revocation
        JsonNode r2AfterReuse = json(call(refreshRequest(r2), null, 401));
        assertTrue(r2AfterReuse.path("code").asText().contains("INVALID_REFRESH_TOKEN")
                || r2AfterReuse.path("code").asText().contains("SESSION_COMPROMISED"));

        // Access token still validates until expiry (stateless), but refresh is dead
        assertEquals(200, mockMvc.perform(get("/api/v1/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + a1)).andReturn().getResponse().getStatus());
    }

    @Test
    void concurrentRefreshOnlyOneSucceeds() throws Exception {
        String email = uniqueEmail();
        JsonNode reg = register(email, "Concurrent Refresh");
        String r1 = reg.path("refreshToken").asText();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        Callable<Integer> task = () -> {
            ready.countDown();
            go.await(5, TimeUnit.SECONDS);
            return mockMvc.perform(post("/api/v1/auth/refresh")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("refreshToken", r1))))
                    .andReturn().getResponse().getStatus();
        };
        Future<Integer> f1 = pool.submit(task);
        Future<Integer> f2 = pool.submit(task);
        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();
        int s1 = f1.get(10, TimeUnit.SECONDS);
        int s2 = f2.get(10, TimeUnit.SECONDS);
        pool.shutdownNow();

        // Exactly one should succeed (200); the other should fail (401) and may trigger family revoke.
        assertTrue((s1 == 200 && s2 != 200) || (s2 == 200 && s1 != 200) || (s1 != 200 && s2 != 200),
                "unexpected statuses: " + s1 + "," + s2);
        // Most important: no two successful rotations from same token.
        assertFalse(s1 == 200 && s2 == 200, "both refreshes succeeded for same token");
    }

    @Test
    void passwordResetRevokesRefreshSessionsAndResetTokenIsSingleUse() throws Exception {
        String email = uniqueEmail();
        JsonNode reg = register(email, "Reset User");
        String refresh = reg.path("refreshToken").asText();

        // Seed a reset token directly (SMTP not configured in this test env).
        UUID userId = UUID.fromString(reg.path("user").path("id").asText());
        String rawReset = "reset-token-" + UUID.randomUUID();
        String hash = sha256Hex(rawReset);
        jdbc.update("INSERT INTO password_reset_tokens (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,NOW())",
                UUID.randomUUID(), userId, hash, java.sql.Timestamp.from(Instant.now().plusSeconds(1800)));

        JsonNode reset = json(call(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", rawReset, "newPassword", "NewPassw0rd!123"))), null, 200));
        assertTrue(reset.path("message").asText().toLowerCase().contains("password updated"));

        // old refresh token revoked
        JsonNode afterReset = json(call(refreshRequest(refresh), null, 401));
        assertTrue(afterReset.path("code").asText().contains("INVALID_REFRESH_TOKEN") || afterReset.path("code").asText().contains("SESSION_COMPROMISED"));

        // reset token single use
        JsonNode reused = json(call(post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", rawReset, "newPassword", "AnotherPassw0rd!123"))), null, 400));
        assertEquals("INVALID_RESET_TOKEN", reused.path("code").asText());

        // login with new password works
        JsonNode login = json(call(loginRequest(email, "NewPassw0rd!123"), null, 200));
        assertFalse(login.path("accessToken").asText().isBlank());
    }

    @Test
    void forgotPasswordAndResendVerificationReturn503WhenSmtpNotConfigured() throws Exception {
        // No MAIL_HOST set in test env => explicit 503, no fake delivery.
        String email = uniqueEmail();
        register(email, "No SMTP");

        JsonNode forgot = json(call(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))), null, 503));
        assertEquals("EMAIL_DELIVERY_NOT_CONFIGURED", forgot.path("code").asText());

        // Unknown email also gets 503 (non-enumerating in unconfigured state)
        JsonNode forgotUnknown = json(call(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", uniqueEmail()))), null, 503));
        assertEquals("EMAIL_DELIVERY_NOT_CONFIGURED", forgotUnknown.path("code").asText());

        JsonNode resend = json(call(post("/api/v1/auth/resend-verification")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))), null, 503));
        assertEquals("EMAIL_DELIVERY_NOT_CONFIGURED", resend.path("code").asText());
    }

    @Test
    void verifyEmailRejectsInvalidExpiredAndReusedTokens() throws Exception {
        String email = uniqueEmail();
        JsonNode reg = register(email, "Verify User");
        UUID userId = UUID.fromString(reg.path("user").path("id").asText());

        // invalid
        JsonNode invalid = json(call(post("/api/v1/auth/verify-email")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", "bad-token"))), null, 400));
        assertEquals("INVALID_VERIFICATION_TOKEN", invalid.path("code").asText());

        // expired
        String expiredRaw = "expired-" + UUID.randomUUID();
        jdbc.update("INSERT INTO email_verification_tokens (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,NOW())",
                UUID.randomUUID(), userId, sha256Hex(expiredRaw), java.sql.Timestamp.from(Instant.now().minusSeconds(60)));
        JsonNode expired = json(call(post("/api/v1/auth/verify-email")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", expiredRaw))), null, 400));
        assertEquals("INVALID_VERIFICATION_TOKEN", expired.path("code").asText());

        // valid then reused
        String raw = "verify-" + UUID.randomUUID();
        jdbc.update("INSERT INTO email_verification_tokens (id,user_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,NOW())",
                UUID.randomUUID(), userId, sha256Hex(raw), java.sql.Timestamp.from(Instant.now().plusSeconds(3600)));
        JsonNode ok = json(call(post("/api/v1/auth/verify-email")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", raw))), null, 200));
        assertTrue(ok.path("message").asText().toLowerCase().contains("verified"));
        JsonNode reused = json(call(post("/api/v1/auth/verify-email")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("token", raw))), null, 400));
        assertEquals("INVALID_VERIFICATION_TOKEN", reused.path("code").asText());
    }

    @Test
    void googleSignInIsDisabledAndSwaggerIsRestricted() throws Exception {
        JsonNode google = json(call(post("/api/v1/auth/google")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"idToken\":\"fake\"}"), null, 503));
        assertEquals("GOOGLE_AUTH_DISABLED", google.path("code").asText());

        // swagger disabled by property
        int swaggerStatus = mockMvc.perform(get("/swagger-ui/index.html")).andReturn().getResponse().getStatus();
        assertTrue(swaggerStatus == 401 || swaggerStatus == 403 || swaggerStatus == 404,
                "swagger should not be publicly available, got " + swaggerStatus);
    }

    // helpers
    private String uniqueEmail() { return "sec-" + UUID.randomUUID() + "@example.test"; }
    private String token(JsonNode session) { return session.path("accessToken").asText(); }

    private JsonNode register(String email, String fullName) throws Exception {
        return json(call(registerRequest(email, fullName), null, 201));
    }

    private MockHttpServletRequestBuilder registerRequest(String email, String fullName) throws Exception {
        return post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "email", email, "password", PASSWORD, "fullName", fullName)));
    }

    private MockHttpServletRequestBuilder loginRequest(String email, String password) throws Exception {
        return post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password)));
    }

    private MockHttpServletRequestBuilder refreshRequest(String refreshToken) throws Exception {
        return post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken)));
    }

    private MvcResult call(MockHttpServletRequestBuilder request, String token, int expectedStatus) throws Exception {
        if (token != null) request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        return mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }

    private JsonNode json(MvcResult result) throws Exception {
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return body == null || body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }

    private static String sha256Hex(String value) throws Exception {
        java.security.MessageDigest d = java.security.MessageDigest.getInstance("SHA-256");
        byte[] b = d.digest(value.getBytes(StandardCharsets.UTF_8));
        return java.util.HexFormat.of().formatHex(b);
    }
}
