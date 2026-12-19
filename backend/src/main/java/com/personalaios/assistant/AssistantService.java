package com.personalaios.assistant;
import com.personalaios.assistant.AssistantDtos.*; import com.personalaios.common.ApiException; import com.personalaios.user.*; import org.springframework.http.HttpStatus; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.time.Instant; import java.util.*;
@Service
public class AssistantService {
 private final UserRepository users; private final AssistantThreadRepository threads; private final AssistantMessageRepository messages; private final AiProviderService ai;
 public AssistantService(UserRepository users,AssistantThreadRepository threads,AssistantMessageRepository messages,AiProviderService ai){this.users=users;this.threads=threads;this.messages=messages;this.ai=ai;}
 private User user(UUID id){return users.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USER_NOT_FOUND","User not found"));}
 private AssistantThreadEntity thread(UUID uid,UUID id){return threads.findByIdAndUserId(id,uid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Thread not found"));}
 private ThreadResponse toThread(AssistantThreadEntity t){return new ThreadResponse(t.getId().toString(),t.getTitle(),t.getUpdatedLabel());}
 private MessageResponse toMsg(AssistantMessageEntity m){return new MessageResponse(m.getId().toString(),m.getRole(),m.getText(),m.getTimestampLabel(),m.getAttachmentJson(),m.getProposalJson(),m.getFollowUpsJson());}
 @Transactional(readOnly=true) public List<ThreadResponse> listThreads(UUID uid){ return threads.findAllByUserIdOrderByUpdatedAtDesc(uid).stream().map(this::toThread).toList(); }
 @Transactional public ThreadResponse createThread(UUID uid, ThreadRequest r){ AssistantThreadEntity t=new AssistantThreadEntity(); t.setUser(user(uid)); t.setTitle(r.title().trim()); t.setUpdatedLabel(Instant.now().toString()); threads.save(t); return toThread(t); }
 @Transactional public void deleteThread(UUID uid, UUID id){ threads.delete(thread(uid,id)); }
 @Transactional(readOnly=true) public ThreadDetailResponse getThread(UUID uid, UUID id){ AssistantThreadEntity t=thread(uid,id); var msgs=messages.findAllByThreadIdAndUserIdOrderByCreatedAtAsc(t.getId(), uid).stream().map(this::toMsg).toList(); return new ThreadDetailResponse(t.getId().toString(),t.getTitle(),t.getUpdatedLabel(),msgs); }
 // Intentionally not transactional: the user message must be committed before the provider call.
 // If the provider is missing/unavailable, the request fails explicitly but the user's message is retained.
 public SendMessageResponse sendMessage(UUID uid, UUID threadId, SendMessageRequest r){ AssistantThreadEntity t=thread(uid,threadId); User u=t.getUser();
  AssistantMessageEntity userMsg=new AssistantMessageEntity(); userMsg.setThread(t); userMsg.setUser(u); userMsg.setRole("user"); userMsg.setText(r.message().trim()); userMsg.setTimestampLabel(Instant.now().toString()); userMsg.setFollowUpsJson("[]"); messages.save(userMsg);
  String reply = ai.generateReply(r.message().trim()); // real provider or explicit config error
  AssistantMessageEntity aiMsg=new AssistantMessageEntity(); aiMsg.setThread(t); aiMsg.setUser(u); aiMsg.setRole("assistant"); aiMsg.setText(reply); aiMsg.setTimestampLabel(Instant.now().toString()); aiMsg.setFollowUpsJson("[]"); messages.save(aiMsg);
  t.setUpdatedLabel(Instant.now().toString()); if("New thread".equalsIgnoreCase(t.getTitle()) || t.getTitle().isBlank()) t.setTitle(r.message().trim().substring(0, Math.min(60,r.message().trim().length()))); threads.save(t);
  return new SendMessageResponse(toMsg(userMsg), toMsg(aiMsg));
 }
}
