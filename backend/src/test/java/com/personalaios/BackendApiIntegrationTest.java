package com.personalaios;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end HTTP integration tests against a real PostgreSQL 16 database.
 * No mocks, no H2, no Testcontainers. Configuration comes from DB_URL/DB_USERNAME/DB_PASSWORD.
 */
@SpringBootTest
@ActiveProfiles("test")
class BackendApiIntegrationTest {

    private static final String PASSWORD = "Passw0rd!123";

    @Autowired
    private WebApplicationContext context;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    // ------------------------------------------------------------------ auth

    @Test
    void authRegistrationLoginValidationJwtAndGoogleAreReal() throws Exception {
        String email = uniqueEmail();
        JsonNode registered = register(email, "Alice Example");
        assertFalse(registered.path("accessToken").asText().isBlank());
        assertEquals(email, registered.path("user").path("email").asText());
        assertEquals("Alice Example", registered.path("user").path("displayName").asText());
        assertFalse(registered.path("user").path("emailVerified").asBoolean());

        JsonNode duplicate = json(call(registerRequest(email, "Alice Example"), null, 409));
        assertEquals("EMAIL_ALREADY_EXISTS", duplicate.path("code").asText());

        JsonNode login = json(call(loginRequest(email, PASSWORD), null, 200));
        String accessToken = login.path("accessToken").asText();
        assertFalse(accessToken.isBlank());

        JsonNode wrongPassword = json(call(loginRequest(email, "WrongPassword!1"), null, 401));
        assertEquals("INVALID_CREDENTIALS", wrongPassword.path("code").asText());

        JsonNode me = json(call(get("/api/v1/users/me"), accessToken, 200));
        assertEquals(email, me.path("email").asText());

        assertUnauthorized(get("/api/v1/users/me"));
        assertUnauthorized(get("/api/v1/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer not-a-real-token"));

        JsonNode validation = json(call(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"not-an-email\",\"password\":\"short\",\"fullName\":\"\"}"), null, 400));
        assertEquals("VALIDATION_ERROR", validation.path("code").asText());

        JsonNode google = json(call(post("/api/v1/auth/google")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"idToken\":\"fake-google-token\"}"), null, 503));
        assertEquals("GOOGLE_AUTH_DISABLED", google.path("code").asText());
        assertTrue(google.path("message").asText().toLowerCase().contains("unavailable"));
    }

    @Test
    void refreshTokenRotationAndRevocation() throws Exception {
        JsonNode registered = register(uniqueEmail(), "Refresh User");
        String r1 = registered.path("refreshToken").asText();

        JsonNode firstRefresh = json(call(refreshRequest(r1), null, 200));
        String r2 = firstRefresh.path("refreshToken").asText();
        String accessFromRefresh = firstRefresh.path("accessToken").asText();
        assertNotEquals(r1, r2);
        assertEquals(200, mockMvc.perform(get("/api/v1/users/me")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessFromRefresh)).andReturn().getResponse().getStatus());

        // Reuse of rotated token must revoke the entire family (security hardening).
        JsonNode reused = json(call(refreshRequest(r1), null, 401));
        assertEquals("SESSION_COMPROMISED", reused.path("code").asText());

        // r2 belongs to the same family and must also be revoked.
        JsonNode r2AfterReuse = json(call(refreshRequest(r2), null, 401));
        assertTrue("INVALID_REFRESH_TOKEN".equals(r2AfterReuse.path("code").asText())
                || "SESSION_COMPROMISED".equals(r2AfterReuse.path("code").asText()));

        // Fresh login creates a new family; logout revokes that token.
        JsonNode login = json(call(loginRequest(registered.path("user").path("email").asText(), PASSWORD), null, 200));
        String r3 = login.path("refreshToken").asText();
        JsonNode logout = json(call(post("/api/v1/auth/logout")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("refreshToken", r3))), login.path("accessToken").asText(), 200));
        assertEquals("Logged out.", logout.path("message").asText());

        JsonNode afterLogout = json(call(refreshRequest(r3), null, 401));
        assertTrue("INVALID_REFRESH_TOKEN".equals(afterLogout.path("code").asText())
                || "SESSION_COMPROMISED".equals(afterLogout.path("code").asText()));
    }

    // --------------------------------------------------------------- isolation

    @Test
    void crossUserIsolationIsEnforcedOnOwnedResources() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Alice Isolation");
        JsonNode bob = register(uniqueEmail(), "Bob Isolation");
        String ta = token(alice);
        String tb = token(bob);

        JsonNode account = json(call(post("/api/v1/finance/accounts")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Alice Checking", "kind", "bank", "balance", new BigDecimal("100.00")))), ta, 201));
        String accountId = account.path("id").asText();

        JsonNode task = json(call(post("/api/v1/productivity/tasks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Alice private task", "dueLabel", "Today", "time", "09:00",
                        "priority", "high", "completed", false, "courseCode", "CS101"))), ta, 201));

        JsonNode thread = json(call(post("/api/v1/assistant/threads")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Alice private thread"))), ta, 201));

        JsonNode notification = json(call(post("/api/v1/notifications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "code", "N1", "title", "Alice only", "body", "private", "moduleCode", "M1",
                        "route", "/private", "timeLabel", "now"))), ta, 201));

        JsonNode bobFinance = json(call(get("/api/v1/finance"), tb, 200));
        assertEquals(0, bobFinance.path("accounts").size());
        assertEquals(0, bobFinance.path("transactions").size());

        JsonNode bobProductivity = json(call(get("/api/v1/productivity"), tb, 200));
        assertEquals(0, bobProductivity.path("tasks").size());

        JsonNode bobNotifications = json(call(get("/api/v1/notifications"), tb, 200));
        assertEquals(0, bobNotifications.size());

        JsonNode bobThreads = json(call(get("/api/v1/assistant/threads"), tb, 200));
        assertEquals(0, bobThreads.size());

        JsonNode updateAttempt = json(call(put("/api/v1/finance/accounts/" + accountId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Hijacked", "kind", "bank", "balance", new BigDecimal("1.00")))), tb, 404));
        assertEquals("NOT_FOUND", updateAttempt.path("code").asText());

        assertEquals(404, mockMvc.perform(delete("/api/v1/finance/accounts/" + accountId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)).andReturn().getResponse().getStatus());

        assertEquals(404, mockMvc.perform(delete("/api/v1/productivity/tasks/" + task.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)).andReturn().getResponse().getStatus());

        assertEquals(404, mockMvc.perform(get("/api/v1/assistant/threads/" + thread.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)).andReturn().getResponse().getStatus());

        assertEquals(404, mockMvc.perform(patch("/api/v1/notifications/" + notification.path("id").asText() + "/read")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"read\":true}")).andReturn().getResponse().getStatus());

        JsonNode aliceFinance = json(call(get("/api/v1/finance"), ta, 200));
        assertEquals(1, aliceFinance.path("accounts").size());
    }

    // ----------------------------------------------------------------- finance

    @Test
    void financeCrudPersistsAndUpdates() throws Exception {
        String token = token(register(uniqueEmail(), "Finance User"));

        JsonNode account = json(call(post("/api/v1/finance/accounts")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Checking", "kind", "bank", "balance", new BigDecimal("1000.50")))), token, 201));
        JsonNode budget = json(call(post("/api/v1/finance/budgets")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "category", "Food", "spent", new BigDecimal("100.00"), "limit", new BigDecimal("500.00")))), token, 201));
        JsonNode goal = json(call(post("/api/v1/finance/goals")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Laptop", "saved", new BigDecimal("200.00"), "target", new BigDecimal("1500.00")))), token, 201));
        JsonNode tx = json(call(post("/api/v1/finance/transactions")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Groceries", "category", "Food", "amount", new BigDecimal("42.75"),
                        "type", "expense", "dateLabel", "Today"))), token, 201));

        JsonNode snapshot = json(call(get("/api/v1/finance"), token, 200));
        assertEquals(1, snapshot.path("accounts").size());
        assertEquals(1, snapshot.path("budgets").size());
        assertEquals(1, snapshot.path("goals").size());
        assertEquals(1, snapshot.path("transactions").size());
        assertEquals(0, new BigDecimal("1000.50").compareTo(snapshot.path("accounts").get(0).path("balance").decimalValue()));

        JsonNode updatedAccount = json(call(put("/api/v1/finance/accounts/" + account.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Checking Updated", "kind", "bank", "balance", new BigDecimal("1250.00")))), token, 200));
        assertEquals("Checking Updated", updatedAccount.path("name").asText());

        JsonNode updatedTx = json(call(put("/api/v1/finance/transactions/" + tx.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Groceries Updated", "category", "Food", "amount", new BigDecimal("50.00"),
                        "type", "expense", "dateLabel", "Yesterday"))), token, 200));
        assertEquals("Groceries Updated", updatedTx.path("title").asText());

        assertEquals(204, mockMvc.perform(delete("/api/v1/finance/budgets/" + budget.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(204, mockMvc.perform(delete("/api/v1/finance/goals/" + goal.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());

        JsonNode afterDelete = json(call(get("/api/v1/finance"), token, 200));
        assertEquals(0, afterDelete.path("budgets").size());
        assertEquals(0, afterDelete.path("goals").size());
        assertEquals(1, afterDelete.path("accounts").size());
        assertEquals(1, afterDelete.path("transactions").size());
    }

    // ------------------------------------------------------------ productivity

    @Test
    void productivityCrudCoversTasksRemindersRoutinesNotesGoals() throws Exception {
        String token = token(register(uniqueEmail(), "Productivity User"));

        JsonNode task = json(call(post("/api/v1/productivity/tasks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Write report", "dueLabel", "Today", "time", "10:00",
                        "priority", "high", "completed", false, "courseCode", "CS101"))), token, 201));
        json(call(post("/api/v1/productivity/tasks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Second task", "dueLabel", "Tomorrow", "time", "11:00",
                        "priority", "low", "completed", true, "courseCode", "CS102"))), token, 201));

        JsonNode reminder = json(call(post("/api/v1/productivity/reminders")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Call bank", "meta", "10:00"))), token, 201));
        JsonNode routine = json(call(post("/api/v1/productivity/routines")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Morning review", "meta", "daily"))), token, 201));
        JsonNode note = json(call(post("/api/v1/productivity/notes")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Lecture note", "meta", "CS101"))), token, 201));
        json(call(post("/api/v1/productivity/goals")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Finish sprint", "meta", "week"))), token, 201));

        JsonNode snapshot = json(call(get("/api/v1/productivity"), token, 200));
        assertEquals(2, snapshot.path("tasks").size());
        assertEquals(1, snapshot.path("reminders").size());
        assertEquals(1, snapshot.path("routines").size());
        assertEquals(1, snapshot.path("notes").size());
        assertEquals(1, snapshot.path("goals").size());

        JsonNode completed = json(call(put("/api/v1/productivity/tasks/" + task.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Write report", "dueLabel", "Today", "time", "10:00",
                        "priority", "high", "completed", true, "courseCode", "CS101"))), token, 200));
        assertTrue(completed.path("completed").asBoolean());

        JsonNode updatedNote = json(call(put("/api/v1/productivity/notes/" + note.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Lecture note updated", "meta", "CS101"))), token, 200));
        assertEquals("Lecture note updated", updatedNote.path("title").asText());

        assertEquals(204, mockMvc.perform(delete("/api/v1/productivity/routines/" + routine.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(204, mockMvc.perform(delete("/api/v1/productivity/reminders/" + reminder.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());

        JsonNode afterDelete = json(call(get("/api/v1/productivity"), token, 200));
        assertEquals(0, afterDelete.path("reminders").size());
        assertEquals(0, afterDelete.path("routines").size());
        assertEquals(1, afterDelete.path("notes").size());
    }

    // ---------------------------------------------------------- study + career

    @Test
    void studyAndCareerCrudPersistsAndChecksOwnership() throws Exception {
        String token = token(register(uniqueEmail(), "Study Career User"));

        JsonNode course = json(call(post("/api/v1/study/courses")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "code", "CS101", "title", "Intro to CS", "credits", 3, "grade", "A",
                        "professor", "Dr. Smith", "schedule", "Mon 09:00", "room", "B1"))), token, 201));
        json(call(post("/api/v1/study/assignments")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Assignment 1", "courseCode", "CS101", "dueLabel", "Friday",
                        "weight", "10%", "progress", new BigDecimal("0.25"), "checklistJson", "[]"))), token, 201));
        json(call(post("/api/v1/study/exams")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "courseCode", "CS101", "title", "Midterm", "daysAway", 14,
                        "dateLabel", "In 2 weeks", "room", "B1", "readiness", 40))), token, 201));
        JsonNode block = json(call(post("/api/v1/study/blocks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Study block", "courseCode", "CS101", "day", "Monday",
                        "time", "18:00", "durationMin", 60, "status", "queued"))), token, 201));

        JsonNode study = json(call(get("/api/v1/study"), token, 200));
        assertEquals(1, study.path("courses").size());
        assertEquals(1, study.path("assignments").size());
        assertEquals(1, study.path("exams").size());
        assertEquals(1, study.path("blocks").size());

        JsonNode updatedCourse = json(call(put("/api/v1/study/courses/" + course.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "code", "CS101", "title", "Intro to Computer Science", "credits", 3, "grade", "A",
                        "professor", "Dr. Smith", "schedule", "Mon 09:00", "room", "B1"))), token, 200));
        assertEquals("Intro to Computer Science", updatedCourse.path("title").asText());

        assertEquals(204, mockMvc.perform(delete("/api/v1/study/blocks/" + block.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(0, json(call(get("/api/v1/study"), token, 200)).path("blocks").size());

        json(call(post("/api/v1/career/goals")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Land internship", "focus", "Engineering", "horizon", "6 months",
                        "progress", new BigDecimal("0.20")))), token, 201));
        JsonNode skill = json(call(post("/api/v1/career/skills")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Java", "proficiency", new BigDecimal("0.75")))), token, 201));
        json(call(post("/api/v1/career/milestones")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Portfolio", "done", false))), token, 201));
        json(call(post("/api/v1/career/projects")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Personal AI OS", "summary", "AI workspace", "stack", "Java, Postgres"))), token, 201));
        JsonNode application = json(call(post("/api/v1/career/applications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "role", "Backend Intern", "company", "Acme", "status", "applied",
                        "updatedLabel", "Today", "nextStep", "Wait", "activityDate", "2026-01-15"))), token, 201));

        JsonNode career = json(call(get("/api/v1/career"), token, 200));
        assertEquals(1, career.path("goals").size());
        assertEquals(1, career.path("skills").size());
        assertEquals(1, career.path("milestones").size());
        assertEquals(1, career.path("projects").size());
        assertEquals(1, career.path("applications").size());

        JsonNode updatedApplication = json(call(put("/api/v1/career/applications/" + application.path("id").asText())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "role", "Backend Intern", "company", "Acme", "status", "interview",
                        "updatedLabel", "Tomorrow", "nextStep", "Prepare", "activityDate", "2026-01-16"))), token, 200));
        assertEquals("interview", updatedApplication.path("status").asText());

        assertEquals(204, mockMvc.perform(delete("/api/v1/career/skills/" + skill.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(0, json(call(get("/api/v1/career"), token, 200)).path("skills").size());
    }

    // --------------------------------------------------------------- workspace

    @Test
    void workspaceMetadataCrudAndSearch() throws Exception {
        String token = token(register(uniqueEmail(), "Workspace User"));
        String unique = "doc-" + UUID.randomUUID();

        JsonNode folder = json(call(post("/api/v1/workspace/folders")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Research"))), token, 201));

        Map<String, Object> document = new HashMap<>();
        document.put("title", "Notes " + unique);
        document.put("category", "note");
        document.put("folderId", folder.path("id").asText());
        document.put("fileName", "notes.md");
        document.put("mimeType", "text/markdown");
        document.put("sizeBytes", 1234);
        document.put("sizeLabel", "1.2 KB");
        document.put("updatedAt", "Today");
        document.put("favorite", false);
        document.put("contentState", "metadata-only");
        document.put("summary", "A summary");
        document.put("takeawaysJson", "[]");

        JsonNode created = json(call(post("/api/v1/workspace/documents")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(document)), token, 201));
        String documentId = created.path("id").asText();
        assertEquals(folder.path("id").asText(), created.path("folderId").asText());

        JsonNode search = json(call(get("/api/v1/workspace/search").param("q", unique), token, 200));
        assertEquals(1, search.size());
        assertEquals(created.path("id").asText(), search.get(0).path("id").asText());

        document.put("favorite", true);
        document.put("summary", "Updated summary");
        JsonNode updated = json(call(put("/api/v1/workspace/documents/" + documentId)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(document)), token, 200));
        assertTrue(updated.path("favorite").asBoolean());
        assertEquals("Updated summary", updated.path("summary").asText());

        assertEquals(204, mockMvc.perform(delete("/api/v1/workspace/folders/" + folder.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());

        JsonNode afterFolderDelete = json(call(get("/api/v1/workspace"), token, 200));
        assertEquals(0, afterFolderDelete.path("folders").size());
        assertEquals(1, afterFolderDelete.path("documents").size());
        assertTrue(afterFolderDelete.path("documents").get(0).path("folderId").isNull());

        assertEquals(204, mockMvc.perform(delete("/api/v1/workspace/documents/" + documentId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(0, json(call(get("/api/v1/workspace/search").param("q", unique), token, 200)).size());
    }

    // -------------------------------------------------------------- automation

    @Test
    void automationRunSafeguardsAndExecutionLog() throws Exception {
        String token = token(register(uniqueEmail(), "Automation User"));

        Map<String, Object> workflow = new HashMap<>();
        workflow.put("name", "Weekly review");
        workflow.put("trigger", "manual");
        workflow.put("condition", "always");
        workflow.put("action", "notify");
        workflow.put("enabled", false);
        workflow.put("permissionsJson", "[]");

        JsonNode created = json(call(post("/api/v1/automation/workflows")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(workflow)), token, 201));
        String id = created.path("id").asText();
        assertEquals("Never", created.path("lastRun").asText());

        JsonNode blocked = json(call(post("/api/v1/automation/workflows/" + id + "/run"), token, 409));
        assertEquals("WORKFLOW_DISABLED", blocked.path("code").asText());

        workflow.put("enabled", true);
        json(call(put("/api/v1/automation/workflows/" + id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(workflow)), token, 200));

        JsonNode run = json(call(post("/api/v1/automation/workflows/" + id + "/run"), token, 200));
        assertNotEquals("Never", run.path("lastRun").asText());

        JsonNode snapshot = json(call(get("/api/v1/automation"), token, 200));
        assertEquals(1, snapshot.path("workflows").size());
        assertEquals(1, snapshot.path("logs").size());
        assertTrue(snapshot.path("logs").get(0).path("detail").asText().contains("No external side effects"));

        assertEquals(204, mockMvc.perform(delete("/api/v1/automation/workflows/" + id)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(0, json(call(get("/api/v1/automation"), token, 200)).path("workflows").size());
    }

    // ---------------------------------------------------------------- assistant

    @Test
    void assistantPersistsMessagesAndFailsExplicitlyWhenProviderIsMissing() throws Exception {
        String token = token(register(uniqueEmail(), "Assistant User"));

        JsonNode thread = json(call(post("/api/v1/assistant/threads")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "New thread"))), token, 201));
        String threadId = thread.path("id").asText();

        JsonNode failure = json(call(post("/api/v1/assistant/threads/" + threadId + "/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("message", "Hello assistant"))), token, 503));
        assertEquals("AI_NOT_CONFIGURED", failure.path("code").asText());
        assertTrue(failure.path("message").asText().contains("No fake AI response"));

        JsonNode detail = json(call(get("/api/v1/assistant/threads/" + threadId), token, 200));
        assertEquals(1, detail.path("messages").size());
        assertEquals("user", detail.path("messages").get(0).path("role").asText());
        assertEquals("Hello assistant", detail.path("messages").get(0).path("text").asText());

        for (JsonNode message : detail.path("messages")) {
            assertNotEquals("assistant", message.path("role").asText());
        }

        assertEquals(204, mockMvc.perform(delete("/api/v1/assistant/threads/" + threadId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
        assertEquals(404, mockMvc.perform(get("/api/v1/assistant/threads/" + threadId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andReturn().getResponse().getStatus());
    }

    // --------------------------------------------------- activity + notifications

    @Test
    void notificationsReadUnreadDismissAndActivityAreUserScoped() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Notifications Alice");
        JsonNode bob = register(uniqueEmail(), "Notifications Bob");
        String ta = token(alice);
        String tb = token(bob);

        JsonNode notification = json(call(post("/api/v1/notifications")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "code", "N1", "title", "Budget alert", "body", "You are near the limit",
                        "moduleCode", "M1", "route", "/module/finance", "timeLabel", "now"))), ta, 201));
        String id = notification.path("id").asText();
        assertFalse(notification.path("read").asBoolean());
        assertFalse(notification.path("dismissed").asBoolean());

        JsonNode list = json(call(get("/api/v1/notifications"), ta, 200));
        assertEquals(1, list.size());
        assertFalse(list.get(0).path("read").asBoolean());

        JsonNode read = json(call(patch("/api/v1/notifications/" + id + "/read")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"read\":true}"), ta, 200));
        assertTrue(read.path("read").asBoolean());

        JsonNode afterRead = json(call(get("/api/v1/notifications"), ta, 200));
        assertTrue(afterRead.get(0).path("read").asBoolean());

        assertEquals(204, mockMvc.perform(delete("/api/v1/notifications/" + id)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + ta)).andReturn().getResponse().getStatus());
        JsonNode afterDismiss = json(call(get("/api/v1/notifications"), ta, 200));
        assertEquals(1, afterDismiss.size());
        assertTrue(afterDismiss.get(0).path("dismissed").asBoolean());

        assertEquals(0, json(call(get("/api/v1/notifications"), tb, 200)).size());
        assertEquals(404, mockMvc.perform(patch("/api/v1/notifications/" + id + "/read")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + tb)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"read\":true}")).andReturn().getResponse().getStatus());

        UUID aliceId = UUID.fromString(alice.path("user").path("id").asText());
        UUID bobId = UUID.fromString(bob.path("user").path("id").asText());
        jdbcTemplate.update("INSERT INTO activity_log (user_id, module_code, module_label, title, detail) VALUES (?,?,?,?,?)",
                aliceId, "M1", "Finance", "Alice activity", "alice detail");
        jdbcTemplate.update("INSERT INTO activity_log (user_id, module_code, module_label, title, detail) VALUES (?,?,?,?,?)",
                bobId, "M1", "Finance", "Bob activity", "bob detail");

        JsonNode aliceActivity = json(call(get("/api/v1/activity"), ta, 200));
        assertEquals(1, aliceActivity.size());
        assertEquals("Alice activity", aliceActivity.get(0).path("title").asText());
        JsonNode bobActivity = json(call(get("/api/v1/activity"), tb, 200));
        assertEquals(1, bobActivity.size());
        assertEquals("Bob activity", bobActivity.get(0).path("title").asText());
    }

    // ---------------------------------------------------------- dashboard/search

    @Test
    void dashboardAndSearchReturnOnlyTheAuthenticatedUsersData() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Dashboard Alice");
        JsonNode bob = register(uniqueEmail(), "Dashboard Bob");
        String ta = token(alice);
        String tb = token(bob);
        // Course code is VARCHAR(40), so keep the search token short enough for every field used.
        String unique = "u" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);

        json(call(post("/api/v1/productivity/tasks")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Task " + unique, "dueLabel", "Today", "time", "09:00",
                        "priority", "high", "completed", false, "courseCode", "CS101"))), ta, 201));
        json(call(post("/api/v1/study/courses")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "code", unique, "title", "Course " + unique, "credits", 3, "grade", "A",
                        "professor", "Prof", "schedule", "Mon", "room", "R1"))), ta, 201));
        Map<String, Object> dashboardDocument = new HashMap<>();
        dashboardDocument.put("title", "Document " + unique);
        dashboardDocument.put("category", "note");
        dashboardDocument.put("folderId", "");
        dashboardDocument.put("fileName", "doc.md");
        dashboardDocument.put("mimeType", "text/markdown");
        dashboardDocument.put("sizeBytes", 10);
        dashboardDocument.put("sizeLabel", "10 B");
        dashboardDocument.put("updatedAt", "Today");
        dashboardDocument.put("favorite", false);
        dashboardDocument.put("contentState", "metadata-only");
        dashboardDocument.put("summary", "s");
        dashboardDocument.put("takeawaysJson", "[]");
        json(call(post("/api/v1/workspace/documents")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dashboardDocument)), ta, 201));
        json(call(post("/api/v1/automation/workflows")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Workflow " + unique, "trigger", "manual", "condition", "always",
                        "action", "notify", "enabled", true, "permissionsJson", "[]"))), ta, 201));

        JsonNode summary = json(call(get("/api/v1/dashboard/summary"), ta, 200));
        assertEquals(1, summary.path("productivity").path("tasksOpen").asInt());
        assertEquals(0, summary.path("productivity").path("tasksDone").asInt());
        assertEquals(1, summary.path("workspace").path("documents").asInt());
        assertEquals(0, summary.path("workspace").path("folders").asInt());
        assertEquals(1, summary.path("automation").path("active").asInt());
        assertEquals(1, summary.path("automation").path("total").asInt());
        assertEquals(1, summary.path("study").path("courses").size());

        JsonNode bobSummary = json(call(get("/api/v1/dashboard/summary"), tb, 200));
        assertEquals(0, bobSummary.path("productivity").path("tasksOpen").asInt());
        assertEquals(0, bobSummary.path("workspace").path("documents").asInt());
        assertEquals(0, bobSummary.path("automation").path("active").asInt());

        JsonNode results = json(call(get("/api/v1/search").param("q", unique), ta, 200)).path("results");
        assertTrue(results.size() >= 3, "expected task/course/document results, got " + results.size());
        boolean sawTask = false;
        boolean sawCourse = false;
        boolean sawDocument = false;
        for (JsonNode result : results) {
            String type = result.path("type").asText();
            if ("task".equals(type)) sawTask = true;
            if ("course".equals(type)) sawCourse = true;
            if ("document".equals(type)) sawDocument = true;
        }
        assertTrue(sawTask && sawCourse && sawDocument);

        assertEquals(0, json(call(get("/api/v1/search").param("q", unique), tb, 200)).path("results").size());
    }

    // --------------------------------------------------------- global search

    @Test
    void globalSearchCoversAllModulesFilteringPaginationAndDeepLinks() throws Exception {
        String token = token(register(uniqueEmail(), "Global Search User"));
        String unique = "s" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);

        postJson("/api/v1/assistant/threads", token, Map.of("title", "Thread " + unique), 201);
        postJson("/api/v1/finance/accounts", token, Map.of(
                "name", "Account " + unique, "kind", "bank", "balance", new BigDecimal("10.00")), 201);
        postJson("/api/v1/finance/budgets", token, Map.of(
                "category", "Budget " + unique, "spent", new BigDecimal("5.00"), "limit", new BigDecimal("50.00")), 201);
        postJson("/api/v1/finance/goals", token, Map.of(
                "name", "Savings " + unique, "saved", new BigDecimal("5.00"), "target", new BigDecimal("50.00")), 201);
        postJson("/api/v1/finance/transactions", token, Map.of(
                "title", "Transaction " + unique, "category", "Food", "amount", new BigDecimal("12.34"),
                "type", "expense", "dateLabel", "Today"), 201);
        postJson("/api/v1/productivity/tasks", token, Map.of(
                "title", "Task " + unique, "dueLabel", "Today", "time", "09:00",
                "priority", "high", "completed", false, "courseCode", "CS101"), 201);
        postJson("/api/v1/productivity/reminders", token, Map.of("title", "Reminder " + unique, "meta", "10:00"), 201);
        postJson("/api/v1/productivity/routines", token, Map.of("title", "Routine " + unique, "meta", "daily"), 201);
        postJson("/api/v1/productivity/notes", token, Map.of("title", "Note " + unique, "meta", "CS101"), 201);
        postJson("/api/v1/productivity/goals", token, Map.of("title", "Productivity goal " + unique, "meta", "week"), 201);
        postJson("/api/v1/study/courses", token, Map.of(
                "code", unique, "title", "Course " + unique, "credits", 3, "grade", "A",
                "professor", "Prof", "schedule", "Mon", "room", "R1"), 201);
        postJson("/api/v1/study/assignments", token, Map.of(
                "title", "Assignment " + unique, "courseCode", unique, "dueLabel", "Friday",
                "weight", "10%", "progress", new BigDecimal("0.25"), "checklistJson", "[]"), 201);
        postJson("/api/v1/study/exams", token, Map.of(
                "courseCode", unique, "title", "Exam " + unique, "daysAway", 7,
                "dateLabel", "In a week", "room", "R1", "readiness", 40), 201);
        postJson("/api/v1/study/blocks", token, Map.of(
                "title", "Block " + unique, "courseCode", unique, "day", "Monday",
                "time", "18:00", "durationMin", 50, "status", "queued"), 201);
        postJson("/api/v1/career/goals", token, Map.of(
                "title", "Career goal " + unique, "focus", "Engineering", "horizon", "6 months",
                "progress", new BigDecimal("0.20")), 201);
        postJson("/api/v1/career/skills", token, Map.of("name", "Skill " + unique, "proficiency", new BigDecimal("0.75")), 201);
        postJson("/api/v1/career/milestones", token, Map.of("title", "Milestone " + unique, "done", false), 201);
        postJson("/api/v1/career/projects", token, Map.of(
                "name", "Project " + unique, "summary", "AI workspace", "stack", "Java"), 201);
        postJson("/api/v1/career/applications", token, Map.of(
                "role", "Role " + unique, "company", "Acme", "status", "applied",
                "updatedLabel", "Today", "nextStep", "Wait", "activityDate", "2026-01-15"), 201);
        JsonNode folder = postJson("/api/v1/workspace/folders", token, Map.of("name", "Folder " + unique), 201);
        Map<String, Object> document = new HashMap<>();
        document.put("title", "Document " + unique);
        document.put("category", "note");
        document.put("folderId", folder.path("id").asText());
        document.put("fileName", "notes.md");
        document.put("mimeType", "text/markdown");
        document.put("sizeBytes", 10);
        document.put("sizeLabel", "10 B");
        document.put("updatedAt", "Today");
        document.put("favorite", false);
        document.put("contentState", "metadata-only");
        document.put("summary", "summary");
        document.put("takeawaysJson", "[]");
        JsonNode createdDocument = postJson("/api/v1/workspace/documents", token, document, 201);
        postJson("/api/v1/automation/workflows", token, Map.of(
                "name", "Workflow " + unique, "trigger", "manual", "condition", "always",
                "action", "notify", "enabled", true, "permissionsJson", "[]"), 201);

        JsonNode firstPage = json(call(get("/api/v1/search")
                .param("q", unique).param("page", "0").param("size", "5"), token, 200));
        assertEquals(unique, firstPage.path("query").asText());
        assertEquals("all", firstPage.path("module").asText());
        assertEquals(0, firstPage.path("page").asInt());
        assertEquals(5, firstPage.path("size").asInt());
        assertEquals(21, firstPage.path("total").asInt());
        assertTrue(firstPage.path("hasMore").asBoolean());
        assertEquals(5, firstPage.path("results").size());
        for (JsonNode result : firstPage.path("results")) {
            assertFalse(result.path("id").asText().isBlank());
            assertFalse(result.path("module").asText().isBlank());
            assertFalse(result.path("type").asText().isBlank());
            assertFalse(result.path("title").asText().isBlank());
            assertFalse(result.path("description").asText().isBlank());
            assertTrue(result.path("route").asText().startsWith("/"));
        }

        java.util.Set<String> seenIds = new java.util.HashSet<>();
        java.util.Set<String> seenModules = new java.util.HashSet<>();
        java.util.Set<String> seenTypes = new java.util.HashSet<>();
        int page = 0;
        boolean hasMore = true;
        while (hasMore && page < 20) {
            JsonNode response = json(call(get("/api/v1/search")
                    .param("q", unique).param("page", String.valueOf(page)).param("size", "5"), token, 200));
            assertEquals(21, response.path("total").asInt());
            for (JsonNode result : response.path("results")) {
                String key = result.path("module").asText() + ":" + result.path("type").asText()
                        + ":" + result.path("id").asText();
                assertTrue(seenIds.add(key), "duplicate result across pages: " + key);
                seenModules.add(result.path("module").asText());
                seenTypes.add(result.path("type").asText());
            }
            hasMore = response.path("hasMore").asBoolean();
            page++;
        }
        assertFalse(hasMore);
        assertEquals(21, seenIds.size());
        assertEquals(java.util.Set.of("assistant", "finance", "productivity", "study", "career", "workspace", "automation"), seenModules);
        assertEquals(java.util.Set.of(
                "thread", "account", "budget", "goal", "transaction", "task", "reminder", "routine", "note",
                "course", "assignment", "exam", "study_block", "skill", "milestone", "project", "application",
                "document", "workflow"), seenTypes);

        JsonNode repeatA = json(call(get("/api/v1/search")
                .param("q", unique).param("page", "0").param("size", "10"), token, 200));
        JsonNode repeatB = json(call(get("/api/v1/search")
                .param("q", unique).param("page", "0").param("size", "10"), token, 200));
        assertEquals(repeatA.path("results").toString(), repeatB.path("results").toString());

        assertModuleFilter(token, unique, "study", 4, "/module/study?course=" + unique);
        assertModuleFilter(token, unique, "finance", 4, "/module/finance");
        assertModuleFilter(token, unique, "productivity", 5, "/module/productivity");
        assertModuleFilter(token, unique, "career", 5, "/module/career");
        assertModuleFilter(token, unique, "workspace", 1, "/module/workspace?document=" + createdDocument.path("id").asText());
        assertModuleFilter(token, unique, "assistant", 1, "/assistant");
        assertModuleFilter(token, unique, "automation", 1, "/module/automation");

        JsonNode study = json(call(get("/api/v1/search")
                .param("q", unique).param("module", "STUDY").param("size", "50"), token, 200));
        assertEquals(4, study.path("total").asInt());
        assertEquals("study", study.path("module").asText());

        JsonNode beyond = json(call(get("/api/v1/search")
                .param("q", unique).param("page", "50").param("size", "5"), token, 200));
        assertEquals(21, beyond.path("total").asInt());
        assertEquals(0, beyond.path("results").size());
        assertFalse(beyond.path("hasMore").asBoolean());
    }

    @Test
    void globalSearchValidatesInputAndTreatsQueryLiterally() throws Exception {
        String token = token(register(uniqueEmail(), "Search Validation User"));
        postJson("/api/v1/productivity/tasks", token, Map.of(
                "title", "Percent 100% done", "dueLabel", "Today", "time", "09:00",
                "priority", "high", "completed", false, "courseCode", "CS101"), 201);
        postJson("/api/v1/productivity/tasks", token, Map.of(
                "title", "Plain task", "dueLabel", "Today", "time", "10:00",
                "priority", "low", "completed", false, "courseCode", "CS101"), 201);
        postJson("/api/v1/productivity/tasks", token, Map.of(
                "title", "O'Brien task", "dueLabel", "Today", "time", "11:00",
                "priority", "low", "completed", false, "courseCode", "CS101"), 201);

        JsonNode percent = json(call(get("/api/v1/search").param("q", "%"), token, 200));
        assertEquals(1, percent.path("total").asInt());
        assertEquals("Percent 100% done", percent.path("results").get(0).path("title").asText());

        JsonNode quote = json(call(get("/api/v1/search").param("q", "O'Brien"), token, 200));
        assertEquals(1, quote.path("total").asInt());
        assertEquals("O'Brien task", quote.path("results").get(0).path("title").asText());

        JsonNode injection = json(call(get("/api/v1/search").param("q", "' OR 1=1 --"), token, 200));
        assertEquals(0, injection.path("total").asInt());
        assertEquals(0, injection.path("results").size());

        JsonNode blank = json(call(get("/api/v1/search").param("q", "   "), token, 200));
        assertEquals(0, blank.path("total").asInt());
        assertTrue(blank.path("results").isEmpty());
        assertFalse(blank.path("hasMore").asBoolean());
        assertEquals("all", blank.path("module").asText());
        assertEquals(20, blank.path("size").asInt());

        JsonNode missing = json(call(get("/api/v1/search"), token, 200));
        assertEquals(0, missing.path("total").asInt());
        assertTrue(missing.path("results").isEmpty());

        assertValidationError(call(get("/api/v1/search").param("q", "x").param("module", "bogus"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x").param("page", "-1"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x").param("page", "10001"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x").param("size", "0"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x").param("size", "51"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x").param("page", "abc"), token, 400));
        assertValidationError(call(get("/api/v1/search").param("q", "x".repeat(101)), token, 400));
        assertUnauthorized(get("/api/v1/search").param("q", "Percent"));
    }

    @Test
    void globalSearchIsUserIsolatedAndReflectsMutations() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Search Alice");
        JsonNode bob = register(uniqueEmail(), "Search Bob");
        String ta = token(alice);
        String tb = token(bob);
        String unique = "iso" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);

        JsonNode aliceTask = postJson("/api/v1/productivity/tasks", ta, Map.of(
                "title", "Alice task " + unique, "dueLabel", "Today", "time", "09:00",
                "priority", "high", "completed", false, "courseCode", "CS101"), 201);
        Map<String, Object> aliceDocument = new HashMap<>();
        aliceDocument.put("title", "Alice doc " + unique);
        aliceDocument.put("category", "note");
        aliceDocument.put("folderId", "");
        aliceDocument.put("fileName", "a.md");
        aliceDocument.put("mimeType", "text/markdown");
        aliceDocument.put("sizeBytes", 5);
        aliceDocument.put("sizeLabel", "5 B");
        aliceDocument.put("updatedAt", "Today");
        aliceDocument.put("favorite", false);
        aliceDocument.put("contentState", "metadata-only");
        aliceDocument.put("summary", "a");
        aliceDocument.put("takeawaysJson", "[]");
        postJson("/api/v1/workspace/documents", ta, aliceDocument, 201);
        JsonNode bobTask = postJson("/api/v1/productivity/tasks", tb, Map.of(
                "title", "Bob task " + unique, "dueLabel", "Today", "time", "09:00",
                "priority", "high", "completed", false, "courseCode", "CS101"), 201);

        JsonNode aliceResults = json(call(get("/api/v1/search").param("q", unique).param("size", "50"), ta, 200));
        assertEquals(2, aliceResults.path("total").asInt());
        for (JsonNode result : aliceResults.path("results")) {
            assertTrue(result.path("title").asText().startsWith("Alice "));
            assertNotEquals(bobTask.path("id").asText(), result.path("id").asText());
        }
        JsonNode bobResults = json(call(get("/api/v1/search").param("q", unique).param("size", "50"), tb, 200));
        assertEquals(1, bobResults.path("total").asInt());
        assertEquals("Bob task " + unique, bobResults.path("results").get(0).path("title").asText());

        String charlieToken = token(register(uniqueEmail(), "Search Charlie"));
        JsonNode charlieResults = json(call(get("/api/v1/search").param("q", unique), charlieToken, 200));
        assertEquals(0, charlieResults.path("total").asInt());
        assertTrue(charlieResults.path("results").isEmpty());

        assertEquals(204, mockMvc.perform(delete("/api/v1/productivity/tasks/" + aliceTask.path("id").asText())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + ta)).andReturn().getResponse().getStatus());
        JsonNode afterDelete = json(call(get("/api/v1/search").param("q", unique).param("size", "50"), ta, 200));
        assertEquals(1, afterDelete.path("total").asInt());
        assertEquals("document", afterDelete.path("results").get(0).path("type").asText());
    }

    private void assertModuleFilter(String token, String query, String module, int expectedTotal, String expectedRoutePrefix) throws Exception {
        JsonNode response = json(call(get("/api/v1/search")
                .param("q", query).param("module", module).param("size", "50"), token, 200));
        assertEquals(expectedTotal, response.path("total").asInt(), "total for module " + module);
        assertEquals(module, response.path("module").asText());
        boolean sawRoute = false;
        for (JsonNode result : response.path("results")) {
            assertEquals(module, result.path("module").asText());
            if (result.path("route").asText().startsWith(expectedRoutePrefix)) sawRoute = true;
        }
        assertTrue(sawRoute, "expected route prefix " + expectedRoutePrefix + " for module " + module);
    }

    private void assertValidationError(MvcResult result) throws Exception {
        JsonNode body = json(result);
        assertEquals("VALIDATION_ERROR", body.path("code").asText());
    }

    // ---------------------------------------------------------------- settings

    @Test
    void settingsDefaultsUpdateAndPersistence() throws Exception {
        JsonNode alice = register(uniqueEmail(), "Settings Alice");
        JsonNode bob = register(uniqueEmail(), "Settings Bob");
        String ta = token(alice);
        String tb = token(bob);

        JsonNode defaults = json(call(get("/api/v1/users/me/settings"), ta, 200));
        assertEquals("concise", defaults.path("assistantTone").asText());
        assertEquals("system", defaults.path("themeMode").asText());
        assertEquals(65, defaults.path("glassIntensity").asInt());
        assertFalse(defaults.path("onboardingCompleted").asBoolean());

        Map<String, Object> update = new HashMap<>();
        update.put("assistantTone", "friendly");
        update.put("assistantAutoConfirmLowRisk", true);
        update.put("themeMode", "dark");
        update.put("glassIntensity", 150);
        update.put("onboardingCompleted", true);
        update.put("selectedPillars", "academic");

        JsonNode updated = json(call(put("/api/v1/users/me/settings")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(update)), ta, 200));
        assertEquals("friendly", updated.path("assistantTone").asText());
        assertEquals("dark", updated.path("themeMode").asText());
        assertEquals(100, updated.path("glassIntensity").asInt());
        assertTrue(updated.path("onboardingCompleted").asBoolean());
        assertEquals("academic", updated.path("selectedPillars").asText());

        JsonNode persisted = json(call(get("/api/v1/users/me/settings"), ta, 200));
        assertEquals("friendly", persisted.path("assistantTone").asText());
        assertEquals("dark", persisted.path("themeMode").asText());
        assertEquals(100, persisted.path("glassIntensity").asInt());

        JsonNode bobDefaults = json(call(get("/api/v1/users/me/settings"), tb, 200));
        assertEquals("concise", bobDefaults.path("assistantTone").asText());
        assertEquals("system", bobDefaults.path("themeMode").asText());
    }


    @Test
    void methodNotAllowedAndUnknownResourceReturnProperStatus() throws Exception {
        JsonNode session = register(uniqueEmail(), "Method User");
        String access = token(session);

        // Known authenticated resource path but unsupported method => 405
        JsonNode methodNotAllowed = json(call(post("/api/v1/dashboard/summary"), access, 405));
        assertEquals("METHOD_NOT_ALLOWED", methodNotAllowed.path("code").asText());

        // Unsupported method on existing controller resource path => 405 (not 500)
        JsonNode methodNotAllowed2 = json(call(get("/api/v1/productivity/tasks/00000000-0000-0000-0000-000000000000"), access, 405));
        assertEquals("METHOD_NOT_ALLOWED", methodNotAllowed2.path("code").asText());

        // Unknown resource ID on a supported method remains 404 (not 405)
        JsonNode missing = json(call(delete("/api/v1/study/courses/00000000-0000-0000-0000-000000000000"), access, 404));
        assertTrue("NOT_FOUND".equals(missing.path("code").asText()) || missing.path("code").asText().length() > 0);
        assertEquals(404, missing.path("status").asInt());
    }
    // ------------------------------------------------------------------ helpers

    private JsonNode postJson(String path, String token, Map<String, Object> body, int expectedStatus) throws Exception {
        return json(call(post(path)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)), token, expectedStatus));
    }

    private String uniqueEmail() {
        return "it-" + UUID.randomUUID() + "@example.test";
    }

    private String token(JsonNode session) {
        return session.path("accessToken").asText();
    }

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
