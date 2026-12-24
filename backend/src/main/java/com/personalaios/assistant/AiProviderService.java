package com.personalaios.assistant;
import com.personalaios.common.ApiException; import com.personalaios.config.AppProperties; import org.springframework.core.env.Environment; import org.springframework.http.*; import org.springframework.stereotype.Service; import org.springframework.web.client.RestClient;
import java.util.Map; import java.util.List;
@Service
public class AiProviderService {
 private static final String GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
 private static final String DEFAULT_GEMINI_MODEL = "gemini-1.5-flash";
 private final AppProperties props; private final Environment env; private final RestClient rest;
 public AiProviderService(AppProperties props, Environment env){
  this.props=props; this.env=env;
  var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
  factory.setConnectTimeout(java.time.Duration.ofSeconds(10));
  factory.setReadTimeout(java.time.Duration.ofSeconds(45));
  this.rest=RestClient.builder().requestFactory(factory).build();
 }
 public String generateReply(String prompt){
  String provider = trimToNull(props.aiProvider());
  String apiKey = trimToNull(props.aiApiKey());
  String baseUrl = trimToNull(props.aiBaseUrl());
  String model = trimToNull(props.aiModel());

  // Server-side Gemini convenience: GEMINI_API_KEY can be provided without exposing it to the client.
  String geminiKey = trimToNull(env.getProperty("GEMINI_API_KEY"));
  if (apiKey == null && geminiKey != null) {
   apiKey = geminiKey;
   if (provider == null) provider = "gemini";
  }
  if (provider != null && provider.equalsIgnoreCase("gemini")) {
   if (baseUrl == null) baseUrl = GEMINI_OPENAI_BASE_URL;
   if (model == null) model = DEFAULT_GEMINI_MODEL;
  }

  if(provider==null || apiKey==null || baseUrl==null || model==null){
   throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_NOT_CONFIGURED", "AI provider is not configured. Set AI_PROVIDER, AI_API_KEY, AI_BASE_URL, and AI_MODEL (or GEMINI_API_KEY for Gemini). No fake AI response was generated.");
  }
  try {
   Map<String,Object> body = Map.of("model", model, "messages", List.of(Map.of("role","user","content", prompt)), "temperature", 0.2);
   Map resp = rest.post().uri(baseUrl).header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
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

 private static String trimToNull(String value) {
  if (value == null) return null;
  String trimmed = value.trim();
  return trimmed.isEmpty() ? null : trimmed;
 }
}
