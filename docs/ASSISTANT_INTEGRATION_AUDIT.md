# Assistant Integration Audit (Batch 7)

Date: 2026-03-13
Repo: D:\p
HEAD at start: 81c3f0d (ea263ca + docs audit commit)
Backend: Spring Boot / PostgreSQL (no backend changes)

## Actual backend contract (inspected)

Source:
- `backend/src/main/java/com/personalaios/assistant/AssistantController.java`
- `AssistantDtos.java`
- `AssistantService.java`
- `AssistantEntities.java`
- `AiProviderService.java`

### Endpoints (auth required, user-scoped)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | /api/v1/assistant/threads | - | ThreadResponse[] |
| POST | /api/v1/assistant/threads | {title} | ThreadResponse (201) |
| GET | /api/v1/assistant/threads/{id} | - | ThreadDetailResponse {id,title,updatedLabel,messages[]} |
| DELETE | /api/v1/assistant/threads/{id} | - | 204 |
| POST | /api/v1/assistant/threads/{id}/messages | {message} | SendMessageResponse {userMessage, assistantMessage} |

### DTOs
- ThreadRequest: title @NotBlank
- ThreadResponse: id,title,updatedLabel
- MessageResponse: id,role,text,timestampLabel,attachmentJson,proposalJson,followUpsJson
- ThreadDetailResponse: id,title,updatedLabel,messages[]
- SendMessageRequest: message @NotBlank
- SendMessageResponse: userMessage,assistantMessage

### Backend behavior (important)
- Ownership enforced by user-scoped repository lookups; not-found/not-owned => 404.
- sendMessage saves user message first, then calls `AiProviderService.generateReply()`, then saves assistant message and updates thread.
- If AI provider not configured/missing key/baseUrl/model, `AiProviderService` throws 503 `AI_NOT_CONFIGURED` with explicit message: "No fake AI response was generated." User message is already persisted.
- AI provider path is OpenAI-compatible HTTP call using server-side env/config (`AI_PROVIDER/AI_API_KEY/AI_BASE_URL/AI_MODEL`). No key exposed to mobile.
- No proposal generation, no follow-up generation, no attachment handling, no action execution endpoint.

## Mobile before Batch 7
- `app/(tabs)/assistant.tsx` used local store/demo replies (`createAssistantReply`), local thread/message state in Zustand; no backend calls.
- `src/api/assistant.ts` existed but was unused by UI.

## Gaps / decisions
- Wire mobile to real backend thread/message APIs.
- No fake AI replies. Surface AI_NOT_CONFIGURED honestly.
- Preserve approve/reject UI components; backend does not produce proposals/actions, so no executable proposals are shown.
- Provider integration is a separate remaining task (server-side config/credentials).
