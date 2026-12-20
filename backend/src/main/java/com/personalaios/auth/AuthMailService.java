package com.personalaios.auth;

import com.personalaios.common.ApiException;
import com.personalaios.config.AppProperties;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class AuthMailService {

    private final JavaMailSender mailSender;
    private final AppProperties props;
    private final Environment env;

    public AuthMailService(JavaMailSender mailSender, AppProperties props, Environment env) {
        this.mailSender = mailSender;
        this.props = props;
        this.env = env;
    }

    public boolean deliveryConfigured() {
        String host = firstNonBlank(
                env.getProperty("MAIL_HOST"),
                env.getProperty("spring.mail.host"),
                System.getenv("MAIL_HOST"),
                System.getProperty("MAIL_HOST"));
        // Spring's default empty value is treated as not configured.
        return host != null && !host.isBlank();
    }

    public void sendVerificationEmail(String toEmail, String rawToken) {
        ensureConfigured();
        String base = normalizeBase(props.appPublicBaseUrl());
        String link = base + "/verify-email?token=" + urlEncode(rawToken);
        send(toEmail,
                "Verify your Personal AI OS email",
                "Verify your email address by opening this link:\n\n" + link + "\n\n" +
                        "If you did not create this account, you can ignore this message. This link expires and can be used once.");
    }

    public void sendPasswordResetEmail(String toEmail, String rawToken) {
        ensureConfigured();
        String base = normalizeBase(props.appPublicBaseUrl());
        String link = base + "/reset-password?token=" + urlEncode(rawToken);
        send(toEmail,
                "Reset your Personal AI OS password",
                "Reset your password by opening this link:\n\n" + link + "\n\n" +
                        "If you did not request this, you can ignore this message. This link expires and can be used once.");
    }

    private void ensureConfigured() {
        // Spring mail host is injected via env; check actual runtime config via property.
        // We rely on MAIL_HOST being set; AppProperties does not carry it, so check via JavaMailSender bean presence is not enough.
        // Use system/env through props pattern: deliveryConfigured() uses env.
        if (!deliveryConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_DELIVERY_NOT_CONFIGURED",
                    "Email delivery is not configured. Set MAIL_HOST/MAIL_* settings to enable verification and password reset emails.");
        }
    }

    private void send(String to, String subject, String text) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            String from = (props.mailFrom() == null || props.mailFrom().isBlank()) ? "no-reply@personalaios.local" : props.mailFrom().trim();
            msg.setFrom(from);
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(text);
            mailSender.send(msg);
        } catch (Exception e) {
            // Do not leak SMTP credentials/internal details.
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_DELIVERY_FAILED",
                    "Email delivery failed. Please try again later.");
        }
    }

    private static String normalizeBase(String base) {
        if (base == null || base.isBlank()) return "http://localhost:8080";
        String b = base.trim();
        while (b.endsWith("/")) b = b.substring(0, b.length() - 1);
        return b;
    }

    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static String firstNonBlank(String... values) {
        if (values == null) return null;
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return null;
    }
}
