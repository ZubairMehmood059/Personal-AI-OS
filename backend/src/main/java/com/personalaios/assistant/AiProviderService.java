package com.personalaios.assistant;
import com.personalaios.common.ApiException; import com.personalaios.config.AppProperties; import org.springframework.http.*; import org.springframework.stereotype.Service; import org.springframework.web.client.RestClient;
import java.util.Map; import java.util.List;
@Service
public class AiProviderService {
 private final AppProperties props; private final RestClient rest;
 public AiProviderService(AppProperties props){
  this.props=props;
  var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
  factory.setConnectTimeout(java.time.Duration.ofSeconds(10));
  factory.setReadTimeout(java.time.Duration.ofSeconds(45));
  this.rest=RestClient.builder().requestFactory(factory).build();
 }
 public String generateReply(String prompt){
  if(props.aiProvider()==null || props.aiProvider().isBlank() || props.aiApiKey()==null || props.aiApiKey().isBlank() || props.aiBaseUrl()==null || props.aiBaseUrl().isBlank() || props.aiModel()==null || props.aiModel().isBlank()){
   throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_NOT_CONFIGURED", "AI provider is not configured. Set AI_PROVIDER, AI_API_KEY, AI_BASE_URL, and AI_MODEL. No fake AI response was generated.");
  }
  try {
   Map<String,Object> body = Map.of("model", props.aiModel(), "messages", List.of(Map.of("role","user","content", prompt)), "temperature", 0.2);
   Map resp = rest.post().uri(props.aiBaseUrl()).header(HttpHeaders.AUTHORIZATION, "Bearer " + props.aiApiKey()).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
   // OpenAI-compatible shape: choices[0].message.content
   if(resp==null) throw new ApiException(HttpStatus.BAD_GATEWAY,"AI_BAD_RESPONSE","AI provider returned empty response");
   Object choicesObj = resp.get("choices");
   if(choicesObj instanceof List choices && !choices.isEmpty()){
    Object first = choices.get(0);
    if(first instanceof Map firstMap){
     Object msg = firstMap.get("message");
     if(msg instanceof Map msgMap && msgMap.get("content") instanceof String content && !content.isBlank()) return content;
    }
   }
   throw new ApiException(HttpStatus.BAD_GATEWAY,"AI_BAD_RESPONSE","AI provider response was missing message content");
  } catch (ApiException e) { throw e; }
  catch (Exception e) { throw new ApiException(HttpStatus.BAD_GATEWAY,"AI_PROVIDER_ERROR","AI provider request failed: " + e.getClass().getSimpleName()); }
 }
}
