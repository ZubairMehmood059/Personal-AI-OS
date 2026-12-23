package com.personalaios.assistant;
import jakarta.validation.constraints.*; import java.util.List;
public class AssistantDtos {
 public record ThreadRequest(@NotBlank @Size(max = 240) String title) {}
 public record ThreadResponse(String id,String title,String updatedLabel) {}
 public record MessageResponse(String id,String role,String text,String timestampLabel,String attachmentJson,String proposalJson,String followUpsJson) {}
 public record ThreadDetailResponse(String id,String title,String updatedLabel,List<MessageResponse> messages) {}
 public record SendMessageRequest(@NotBlank @Size(max = 8000) String message) {}
 public record SendMessageResponse(MessageResponse userMessage, MessageResponse assistantMessage) {}
}
