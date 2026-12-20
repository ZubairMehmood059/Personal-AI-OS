package com.personalaios;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.personalaios.config.AppProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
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

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Real binary upload/download integration tests against PostgreSQL with the
 * local filesystem storage provider. No mocked upload responses.
 */
@SpringBootTest
@ActiveProfiles("test")
class WorkspaceFileStorageIntegrationTest {

    private static final String PASSWORD = "Passw0rd!123";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private AppProperties props;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    @Test
    void workspaceUploadDownloadIntegrityOwnershipAndDelete() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Storage Alice");
        JsonNode bob = register(uniqueEmail(), "Storage Bob");
        String ta = token(alice);
        String tb = token(bob);
        String aliceId = alice.path("user").path("id").asText();
        String uniqueTitle = "Quarterly Report " + UUID.randomUUID();

        JsonNode folder = json(call(post("/api/v1/workspace/folders")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Uploads"))), ta, 201));
        String folderId = folder.path("id").asText();

        byte[] pdf = pdfBytes("alice-report");
        String expectedHash = sha256(pdf);
        // Filename contains traversal components and a mismatched uppercase extension;
        // declared MIME is deliberately wrong. Server must derive both from content.
        MockMultipartFile file = new MockMultipartFile(
                "file", "..\\..\\Quarterly Report.PDF", "application/x-msdownload", pdf);

        JsonNode created = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(file)
                .param("title", uniqueTitle)
                .param("folderId", folderId), ta, 201));
        String documentId = created.path("id").asText();
        assertFalse(documentId.isBlank());
        assertEquals(uniqueTitle, created.path("title").asText());
        assertEquals("PDF", created.path("category").asText());
        assertEquals(folderId, created.path("folderId").asText());
        assertEquals("Quarterly Report.pdf", created.path("fileName").asText());
        assertEquals("application/pdf", created.path("mimeType").asText());
        assertEquals(pdf.length, created.path("sizeBytes").asLong());
        assertFalse(created.path("sizeLabel").asText().isBlank());
        assertEquals("stored", created.path("contentState").asText());
        assertEquals(expectedHash, created.path("checksumSha256").asText());
        assertFalse(created.path("updatedAt").asText().isBlank());
        assertTrue(created.path("storageKey").isMissingNode());
        assertTrue(created.path("storageProvider").isMissingNode());

        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT storage_key, storage_provider, checksum_sha256, content_state, user_id, size_bytes "
                        + "FROM workspace_documents WHERE id = ?", UUID.fromString(documentId));
        String storageKey = (String) row.get("storage_key");
        assertEquals("local", row.get("storage_provider"));
        assertEquals(expectedHash, row.get("checksum_sha256"));
        assertEquals("stored", row.get("content_state"));
        assertEquals(UUID.fromString(aliceId), row.get("user_id"));
        assertEquals((long) pdf.length, ((Number) row.get("size_bytes")).longValue());
        assertTrue(storageKey.matches("users/" + aliceId + "/documents/[0-9a-f-]{36}"));
        assertFalse(storageKey.toLowerCase().contains("quarterly"));
        assertFalse(storageKey.contains(".."));
        Path storedPath = Path.of(props.storageLocalRoot()).toAbsolutePath().normalize().resolve(storageKey);
        assertTrue(Files.isRegularFile(storedPath));
        assertArrayEquals(pdf, Files.readAllBytes(storedPath));

        JsonNode snapshot = json(call(get("/api/v1/workspace"), ta, 200));
        assertEquals(1, snapshot.path("documents").size());
        assertEquals(documentId, snapshot.path("documents").get(0).path("id").asText());
        JsonNode search = json(call(get("/api/v1/workspace/search").param("q", uniqueTitle), ta, 200));
        assertEquals(1, search.size());
        assertEquals(documentId, search.get(0).path("id").asText());

        // Real download + binary integrity.
        MvcResult downloaded = download(documentId, ta, 200);
        assertEquals("application/pdf", downloaded.getResponse().getContentType());
        String disposition = downloaded.getResponse().getHeader(HttpHeaders.CONTENT_DISPOSITION);
        assertNotNull(disposition);
        assertTrue(disposition.startsWith("attachment"));
        assertTrue(disposition.contains("Quarterly Report.pdf"));
        assertEquals("private, no-store", downloaded.getResponse().getHeader(HttpHeaders.CACHE_CONTROL));
        assertEquals("nosniff", downloaded.getResponse().getHeader("X-Content-Type-Options"));
        byte[] downloadedBytes = downloaded.getResponse().getContentAsByteArray();
        assertArrayEquals(pdf, downloadedBytes);
        assertEquals(expectedHash, sha256(downloadedBytes));

        // Authentication and cross-user isolation (IDOR).
        assertUnauthorized(get("/api/v1/workspace/documents/" + documentId + "/download"));
        assertEquals(404, mockMvc.perform(get("/api/v1/workspace/documents/" + documentId + "/download")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)).andReturn().getResponse().getStatus());
        assertEquals(404, mockMvc.perform(delete("/api/v1/workspace/documents/" + documentId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)).andReturn().getResponse().getStatus());
        assertTrue(Files.isRegularFile(storedPath));

        // Metadata PUT cannot overwrite server-owned stored file facts.
        Map<String, Object> metadata = new HashMap<>();
        metadata.put("title", uniqueTitle + " updated");
        metadata.put("category", "NOTES");
        metadata.put("folderId", folderId);
        metadata.put("fileName", "hijacked.txt");
        metadata.put("mimeType", "text/plain");
        metadata.put("sizeBytes", 1);
        metadata.put("sizeLabel", "1 B");
        metadata.put("updatedAt", "2026-01-01T00:00:00Z");
        metadata.put("favorite", true);
        metadata.put("contentState", "metadata-only");
        metadata.put("summary", "Updated notes");
        metadata.put("takeawaysJson", "[\"kept\"]");
        JsonNode updated = json(call(put("/api/v1/workspace/documents/" + documentId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(metadata)), ta, 200));
        assertEquals(uniqueTitle + " updated", updated.path("title").asText());
        assertTrue(updated.path("favorite").asBoolean());
        assertEquals("Quarterly Report.pdf", updated.path("fileName").asText());
        assertEquals("application/pdf", updated.path("mimeType").asText());
        assertEquals(pdf.length, updated.path("sizeBytes").asLong());
        assertEquals("stored", updated.path("contentState").asText());
        assertEquals(expectedHash, updated.path("checksumSha256").asText());
        assertEquals("Updated notes", updated.path("summary").asText());

        // Legacy metadata-only endpoint cannot create a stored row or forged storage state.
        Map<String, Object> legacy = new HashMap<>();
        legacy.put("title", "Legacy " + UUID.randomUUID());
        legacy.put("category", "NOTES");
        legacy.put("fileName", "legacy.md");
        legacy.put("mimeType", "text/markdown");
        legacy.put("sizeBytes", 12);
        legacy.put("contentState", "stored");
        legacy.put("summary", "");
        legacy.put("takeawaysJson", "[]");
        JsonNode legacyCreated = json(call(post("/api/v1/workspace/documents")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(legacy)), ta, 201));
        String legacyId = legacyCreated.path("id").asText();
        assertEquals("metadata-only", legacyCreated.path("contentState").asText());
        assertTrue(jdbcTemplate.queryForObject(
                "SELECT storage_key FROM workspace_documents WHERE id = ?", String.class, UUID.fromString(legacyId)) == null);
        JsonNode notStored = json(call(get("/api/v1/workspace/documents/" + legacyId + "/download"), ta, 409));
        assertEquals("FILE_NOT_STORED", notStored.path("code").asText());
        assertEquals(204, mockMvc.perform(delete("/api/v1/workspace/documents/" + legacyId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + ta)).andReturn().getResponse().getStatus());

        // Delete removes metadata and stored bytes.
        assertEquals(204, mockMvc.perform(delete("/api/v1/workspace/documents/" + documentId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + ta)).andReturn().getResponse().getStatus());
        assertFalse(Files.exists(storedPath));
        assertEquals(0, json(call(get("/api/v1/workspace"), ta, 200)).path("documents").size());
        assertEquals(404, mockMvc.perform(get("/api/v1/workspace/documents/" + documentId + "/download")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + ta)).andReturn().getResponse().getStatus());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM workspace_documents WHERE id = ?", Integer.class, UUID.fromString(documentId)));
    }

    @Test
    void workspaceUploadValidatesContentSizeNamesAndDuplicates() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Validation Alice");
        String ta = token(alice);
        String aliceId = alice.path("user").path("id").asText();
        Path userRoot = Path.of(props.storageLocalRoot()).toAbsolutePath().normalize()
                .resolve("users").resolve(aliceId);

        // Duplicate display names are deterministically suffixed, case-insensitively.
        byte[] pdf1 = pdfBytes("duplicate-1");
        byte[] pdf2 = pdfBytes("duplicate-2");
        JsonNode first = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "Notes.pdf", "application/pdf", pdf1)), ta, 201));
        JsonNode second = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "Notes.pdf", "application/pdf", pdf2)), ta, 201));
        JsonNode third = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "notes.PDF", "application/pdf", pdfBytes("duplicate-3"))), ta, 201));
        assertEquals("Notes.pdf", first.path("fileName").asText());
        assertEquals("Notes (2).pdf", second.path("fileName").asText());
        assertEquals("notes (3).pdf", third.path("fileName").asText());
        assertNotEquals(first.path("id").asText(), second.path("id").asText());
        assertFalse(java.util.Arrays.equals(download(first.path("id").asText(), ta, 200)
                .getResponse().getContentAsByteArray(), pdf2));
        assertArrayEquals(pdf2, download(second.path("id").asText(), ta, 200)
                .getResponse().getContentAsByteArray());

        // Text/markdown/CSV detection ignores declared MIME; UTF-8 content is preserved.
        String markdown = "# Notes\n\n- Überblick: naïve café\n";
        byte[] markdownBytes = markdown.getBytes(StandardCharsets.UTF_8);
        JsonNode md = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "study.md", "application/octet-stream", markdownBytes))
                .param("category", "NOTES"), ta, 201));
        assertEquals("text/markdown", md.path("mimeType").asText());
        assertEquals("NOTES", md.path("category").asText());
        assertEquals(sha256(markdownBytes), md.path("checksumSha256").asText());
        assertArrayEquals(markdownBytes, download(md.path("id").asText(), ta, 200)
                .getResponse().getContentAsByteArray());

        byte[] csvBytes = "name,score\nAda,98\nGrace,97\n".getBytes(StandardCharsets.UTF_8);
        JsonNode csv = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "grades.csv", "text/plain", csvBytes)), ta, 201));
        assertEquals("text/csv", csv.path("mimeType").asText());
        assertEquals("SHEETS", csv.path("category").asText());
        assertEquals("grades.csv", csv.path("fileName").asText());

        // Office container identity comes from ZIP contents, not the lying filename/MIME.
        byte[] docx = zipBytes(Map.of(
                "[Content_Types].xml", "<Types/>".getBytes(StandardCharsets.UTF_8),
                "word/document.xml", "<w:document/>".getBytes(StandardCharsets.UTF_8)));
        JsonNode docxDoc = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "..\\essay.bin", "application/octet-stream", docx)), ta, 201));
        assertEquals("application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                docxDoc.path("mimeType").asText());
        assertEquals("essay.docx", docxDoc.path("fileName").asText());
        assertEquals("NOTES", docxDoc.path("category").asText());
        assertArrayEquals(docx, download(docxDoc.path("id").asText(), ta, 200)
                .getResponse().getContentAsByteArray());

        byte[] xlsx = zipBytes(Map.of(
                "[Content_Types].xml", "<Types/>".getBytes(StandardCharsets.UTF_8),
                "xl/workbook.xml", "<workbook/>".getBytes(StandardCharsets.UTF_8)));
        JsonNode xlsxDoc = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "budget.xlsx", "application/octet-stream", xlsx)), ta, 201));
        assertEquals("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                xlsxDoc.path("mimeType").asText());
        assertEquals("SHEETS", xlsxDoc.path("category").asText());

        // Invalid/corrupt/unsupported bytes are rejected even with an allowed-looking name/MIME.
        int docCountBefore = json(call(get("/api/v1/workspace"), ta, 200)).path("documents").size();
        JsonNode unsupported = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "malware.pdf", "application/pdf",
                        new byte[]{'M', 'Z', (byte) 0x90, 0, 3, 0, 0, 0})), ta, 400));
        assertEquals("UNSUPPORTED_FILE_TYPE", unsupported.path("code").asText());
        JsonNode textNamedPdf = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "fake.pdf", "application/pdf",
                        "just some plain text".getBytes(StandardCharsets.UTF_8))), ta, 400));
        assertEquals("UNSUPPORTED_FILE_TYPE", textNamedPdf.path("code").asText());
        JsonNode corruptZip = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "broken.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        new byte[]{'P', 'K', 3, 4, 0, 0, 0, 0})), ta, 400));
        assertEquals("UNSUPPORTED_FILE_TYPE", corruptZip.path("code").asText());
        assertEquals(docCountBefore, json(call(get("/api/v1/workspace"), ta, 200)).path("documents").size());

        // Empty, missing, invalid category, invalid/foreign folder and oversized uploads.
        JsonNode empty = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0])), ta, 400));
        assertEquals("EMPTY_FILE", empty.path("code").asText());
        JsonNode missingPart = json(call(multipart("/api/v1/workspace/documents/upload")
                .param("title", "no file"), ta, 400));
        assertEquals("INVALID_UPLOAD", missingPart.path("code").asText());
        JsonNode badCategory = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "ok.pdf", "application/pdf", pdfBytes("bad-cat")))
                .param("category", "VIDEO"), ta, 400));
        assertEquals("VALIDATION_ERROR", badCategory.path("code").asText());
        JsonNode badFolder = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "ok.pdf", "application/pdf", pdfBytes("bad-folder")))
                .param("folderId", "not-a-uuid"), ta, 400));
        assertEquals("VALIDATION_ERROR", badFolder.path("code").asText());

        JsonNode bob = register(uniqueEmail(), "Validation Bob");
        String tb = token(bob);
        JsonNode bobFolder = json(call(post("/api/v1/workspace/folders")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Bob private"))), tb, 201));
        long userFilesBeforeCompensation = storedFileCount(userRoot);
        JsonNode foreignFolder = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "foreign.pdf", "application/pdf", pdfBytes("foreign-folder")))
                .param("folderId", bobFolder.path("id").asText()), ta, 404));
        assertEquals("NOT_FOUND", foreignFolder.path("code").asText());
        assertEquals(userFilesBeforeCompensation, storedFileCount(userRoot),
                "stored object must be removed when metadata transaction fails");
        assertEquals(docCountBefore, json(call(get("/api/v1/workspace"), ta, 200)).path("documents").size());

        byte[] oversized = new byte[20 * 1024 * 1024 + 1];
        oversized[0] = '%';
        oversized[1] = 'P';
        oversized[2] = 'D';
        oversized[3] = 'F';
        oversized[4] = '-';
        JsonNode tooLarge = json(call(multipart("/api/v1/workspace/documents/upload")
                .file(new MockMultipartFile("file", "huge.pdf", "application/pdf", oversized)), ta, 413));
        assertEquals("FILE_TOO_LARGE", tooLarge.path("code").asText());
        assertEquals(docCountBefore, json(call(get("/api/v1/workspace"), ta, 200)).path("documents").size());
        assertEquals(userFilesBeforeCompensation, storedFileCount(userRoot));

        // All stored files remain downloadable and distinct after duplicate handling.
        for (JsonNode doc : new JsonNode[]{first, second, third, md, csv, docxDoc, xlsxDoc}) {
            MvcResult result = download(doc.path("id").asText(), ta, 200);
            assertTrue(result.getResponse().getContentAsByteArray().length > 0);
        }
    }

    private MvcResult download(String documentId, String token, int expectedStatus) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/v1/workspace/documents/" + documentId + "/download")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        return mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }

    private byte[] pdfBytes(String marker) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes("%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII));
        out.writeBytes(("1 0 obj << /Type /Catalog /Marker (" + marker + ") >> endobj\n")
                .getBytes(StandardCharsets.UTF_8));
        byte[] binary = new byte[256];
        for (int i = 0; i < binary.length; i++) {
            binary[i] = (byte) ((i * 31) + marker.length());
        }
        out.writeBytes(binary);
        out.writeBytes("\n%%EOF\n".getBytes(StandardCharsets.US_ASCII));
        return out.toByteArray();
    }

    private byte[] zipBytes(Map<String, byte[]> entries) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(out)) {
            for (Map.Entry<String, byte[]> entry : entries.entrySet()) {
                zip.putNextEntry(new ZipEntry(entry.getKey()));
                zip.write(entry.getValue());
                zip.closeEntry();
            }
        }
        return out.toByteArray();
    }

    private String sha256(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    private long storedFileCount(Path userRoot) throws IOException {
        if (!Files.exists(userRoot)) return 0;
        try (Stream<Path> walk = Files.walk(userRoot)) {
            return walk.filter(Files::isRegularFile).count();
        }
    }

    private String uniqueEmail() {
        return "fs-" + UUID.randomUUID() + "@example.test";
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

    private void assertUnauthorized(MockHttpServletRequestBuilder request) throws Exception {
        int status = mockMvc.perform(request).andReturn().getResponse().getStatus();
        assertTrue(status == 401 || status == 403, "expected 401/403 but got " + status);
    }
}
