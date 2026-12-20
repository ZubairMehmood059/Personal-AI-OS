package com.personalaios;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.personalaios.storage.StorageException;
import com.personalaios.storage.StorageProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Verifies real failure handling with a controlled storage provider that fails
 * every operation (not a mocked upload response). PostgreSQL remains real.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(WorkspaceStorageFailureIntegrationTest.FailingStorageConfig.class)
class WorkspaceStorageFailureIntegrationTest {

    private static final String PASSWORD = "Passw0rd!123";

    @TestConfiguration
    static class FailingStorageConfig {
        @Bean
        @Primary
        StorageProvider failingStorageProvider() {
            return new FailingStorageProvider();
        }
    }

    static class FailingStorageProvider implements StorageProvider {
        @Override
        public String providerName() {
            return "failing";
        }

        @Override
        public void put(String key, Path source, String contentType, long sizeBytes) {
            throw new StorageException("Simulated storage outage");
        }

        @Override
        public StoredObject open(String key) {
            throw new StorageException("Simulated storage outage");
        }

        @Override
        public void delete(String key) {
            throw new StorageException("Simulated storage outage");
        }

        @Override
        public boolean exists(String key) {
            throw new StorageException("Simulated storage outage");
        }
    }

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    @Test
    void uploadStorageFailureCreatesNoMetadataOrSuccessAndDeleteFailureRollsBack() throws Exception {
        JsonNode user = register(uniqueEmail(), "Failure User");
        String token = token(user);
        String userId = user.path("user").path("id").asText();

        byte[] pdf = "%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"
                .getBytes(StandardCharsets.US_ASCII);
        MvcResult uploadResult = call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "outage.pdf", "application/pdf", pdf)), token, 503);
        JsonNode uploadError = json(uploadResult);
        assertEquals("STORAGE_UNAVAILABLE", uploadError.path("code").asText());
        assertFalse(uploadResult.getResponse().getContentAsString(StandardCharsets.UTF_8)
                .contains("Simulated storage outage"));
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM workspace_documents WHERE user_id = ?",
                Integer.class, UUID.fromString(userId)));
        assertEquals(0, json(call(get("/api/v1/workspace"), token, 200)).path("documents").size());

        // Seed a stored metadata row whose object delete will fail via the provider.
        UUID documentId = UUID.randomUUID();
        String key = "users/" + userId + "/documents/" + UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO workspace_documents
                  (id, user_id, title, category, file_name, mime_type, size_bytes, size_label,
                   updated_at_label, favorite, content_state, summary, takeaways_json,
                   storage_key, storage_provider, checksum_sha256, created_at, updated_at)
                VALUES (?, ?, 'Stored during outage', 'PDF', 'stored.pdf', 'application/pdf', ?,
                        '10 B', '', false, 'stored', '', '[]'::jsonb, ?, 'failing', ?, NOW(), NOW())
                """, documentId, UUID.fromString(userId), pdf.length, key, "a".repeat(64));

        MvcResult deleteResult = call(delete("/api/v1/workspace/documents/" + documentId), token, 503);
        assertEquals("STORAGE_UNAVAILABLE", json(deleteResult).path("code").asText());
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM workspace_documents WHERE id = ?", Integer.class, documentId),
                "metadata delete must roll back when object deletion fails");

        JsonNode snapshot = json(call(get("/api/v1/workspace"), token, 200));
        assertEquals(1, snapshot.path("documents").size());
        assertEquals(documentId.toString(), snapshot.path("documents").get(0).path("id").asText());

        MvcResult downloadResult = call(get("/api/v1/workspace/documents/" + documentId + "/download"), token, 503);
        assertEquals("STORAGE_UNAVAILABLE", json(downloadResult).path("code").asText());
        assertFalse(downloadResult.getResponse().getContentAsString(StandardCharsets.UTF_8)
                .contains("Simulated storage outage"));

        jdbcTemplate.update("DELETE FROM workspace_documents WHERE id = ?", documentId);
    }

    private String uniqueEmail() {
        return "fsf-" + UUID.randomUUID() + "@example.test";
    }

    private String token(JsonNode session) {
        return session.path("accessToken").asText();
    }

    private JsonNode register(String email, String fullName) throws Exception {
        return json(call(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "email", email, "password", PASSWORD, "fullName", fullName))), null, 201));
    }

    private MvcResult call(MockHttpServletRequestBuilder request, String token, int expectedStatus) throws Exception {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }

    private MvcResult call(org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder request, String token, int expectedStatus) throws Exception {
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }

    private JsonNode json(MvcResult result) throws Exception {
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return body == null || body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }
}
