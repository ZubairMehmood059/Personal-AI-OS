package com.personalaios;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.io.*;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.auth-rate-limit-enabled=false",
        "app.auth-rate-limit-window-seconds=900"
})
@ActiveProfiles("test")
class AuthSmtpDeliveryIntegrationTest {

    static TestSmtpServer smtp;

    @BeforeAll
    static void startSmtp() throws Exception {
        smtp = new TestSmtpServer();
        smtp.start();
    }

    @AfterAll
    static void stopSmtp() throws Exception {
        if (smtp != null) smtp.stop();
    }

    @DynamicPropertySource
    static void mailProps(DynamicPropertyRegistry r) {
        r.add("spring.mail.host", () -> "127.0.0.1");
        r.add("spring.mail.port", () -> smtp.port);
        r.add("spring.mail.properties.mail.smtp.auth", () -> "false");
        r.add("spring.mail.properties.mail.smtp.starttls.enable", () -> "false");
        r.add("MAIL_HOST", () -> "127.0.0.1");
    }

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
        smtp.messages.clear();
    }

    @Test
    void forgotPasswordSendsRealSmtpEmailAndPreventsEnumeration() throws Exception {
        String email = uniqueEmail();
        register(email, "SMTP User");

        JsonNode resp = json(call(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))), null, 200));
        assertTrue(resp.path("message").asText().toLowerCase().contains("if an account exists"));

        String msg = smtp.waitForMessageContaining("Reset your Personal AI OS password", 5000);
        assertNotNull(msg);
        assertTrue(msg.contains("reset-password?token="));

        // unknown email returns same neutral message and does not send mail
        smtp.messages.clear();
        JsonNode resp2 = json(call(post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", uniqueEmail()))), null, 200));
        assertEquals(resp.path("message").asText(), resp2.path("message").asText());
        Thread.sleep(300);
        assertTrue(smtp.messages.isEmpty());
    }

    @Test
    void resendVerificationSendsRealSmtpEmail() throws Exception {
        String email = uniqueEmail();
        register(email, "Verify SMTP");
        // register may or may not send verification depending on delivery config; clear then resend
        smtp.messages.clear();

        JsonNode resp = json(call(post("/api/v1/auth/resend-verification")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))), null, 200));
        assertTrue(resp.path("message").asText().toLowerCase().contains("if an account exists"));

        String msg = smtp.waitForMessageContaining("Verify your Personal AI OS email", 5000);
        assertNotNull(msg);
        assertTrue(msg.contains("verify-email?token="));
    }

    private String uniqueEmail() { return "smtp-" + UUID.randomUUID() + "@example.test"; }
    private JsonNode register(String email, String fullName) throws Exception {
        return json(call(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", PASSWORD, "fullName", fullName))), null, 201));
    }
    private MvcResult call(MockHttpServletRequestBuilder request, String token, int expectedStatus) throws Exception {
        if (token != null) request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        return mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }
    private JsonNode json(MvcResult result) throws Exception {
        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return body == null || body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
    }

    /** Minimal SMTP sink for local tests (real SMTP conversation). */
    static class TestSmtpServer {
        final java.util.List<String> messages = new CopyOnWriteArrayList<>();
        private ServerSocket server;
        private final AtomicBoolean running = new AtomicBoolean(false);
        private Thread thread;
        int port;

        void start() throws Exception {
            server = new ServerSocket();
            server.bind(new InetSocketAddress("127.0.0.1", 0));
            port = server.getLocalPort();
            running.set(true);
            thread = new Thread(this::acceptLoop, "test-smtp");
            thread.setDaemon(true);
            thread.start();
        }

        void stop() throws Exception {
            running.set(false);
            if (server != null) server.close();
            if (thread != null) thread.join(2000);
        }

        String waitForMessageContaining(String needle, long timeoutMs) throws Exception {
            long end = System.currentTimeMillis() + timeoutMs;
            while (System.currentTimeMillis() < end) {
                for (String m : messages) if (m.contains(needle)) return m;
                Thread.sleep(50);
            }
            return null;
        }

        private void acceptLoop() {
            while (running.get()) {
                try (Socket socket = server.accept()) {
                    handle(socket);
                } catch (Exception ignored) {
                    if (!running.get()) break;
                }
            }
        }

        private void handle(Socket socket) throws Exception {
            socket.setSoTimeout(5000);
            BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            BufferedWriter out = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));
            send(out, "220 localhost test-smtp");
            String line;
            boolean data = false;
            StringBuilder dataBuf = new StringBuilder();
            while ((line = in.readLine()) != null) {
                if (data) {
                    if (".".equals(line)) {
                        data = false;
                        messages.add(dataBuf.toString());
                        dataBuf.setLength(0);
                        send(out, "250 OK");
                    } else {
                        dataBuf.append(line).append("\n");
                    }
                    continue;
                }
                String upper = line.toUpperCase();
                if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
                    send(out, "250-localhost");
                    send(out, "250 OK");
                } else if (upper.startsWith("MAIL FROM:")) {
                    send(out, "250 OK");
                } else if (upper.startsWith("RCPT TO:")) {
                    send(out, "250 OK");
                } else if (upper.startsWith("DATA")) {
                    data = true;
                    send(out, "354 End data with <CR><LF>.<CR><LF>");
                } else if (upper.startsWith("QUIT")) {
                    send(out, "221 Bye");
                    break;
                } else if (upper.startsWith("RSET") || upper.startsWith("NOOP")) {
                    send(out, "250 OK");
                } else {
                    send(out, "250 OK");
                }
            }
        }

        private void send(BufferedWriter out, String line) throws Exception {
            out.write(line);
            out.write("\r\n");
            out.flush();
        }
    }
}
