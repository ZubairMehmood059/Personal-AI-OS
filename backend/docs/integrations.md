# Integrations

## AI Provider (implemented configurable contract)
- Config: AI_PROVIDER, AI_API_KEY, AI_MODEL, AI_BASE_URL.
- Endpoint: POST /api/v1/assistant/threads/{id}/messages.
- Behavior: if not configured, returns explicit AI_NOT_CONFIGURED (503) with no fake response. If configured, makes server-side HTTP request to configured OpenAI-compatible chat completions endpoint and persists user/assistant messages.
- Status: BLOCKED BY MISSING CREDENTIALS (not runtime-verified).

## Google Sign-In
- Config: GOOGLE_CLIENT_ID.
- Behavior: endpoint exists but returns explicit blocked/not-implemented error until real server-side ID token verification is added/configured. No fake auth.
- Status: BLOCKED BY MISSING CREDENTIALS / NOT IMPLEMENTED.

## Email delivery
- Config: MAIL_* and MAIL_FROM.
- Behavior: forgot-password/reset/verification token flows are persisted; delivery is not simulated. Real provider wiring required.
- Status: BLOCKED BY MISSING CREDENTIALS.
