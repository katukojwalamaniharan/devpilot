package com.maniharanchary.devpilot.ai;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

/**
 * Calls Gemini with the user's own API key (BYOK).
 * The key arrives per request, is used once, and is never stored or logged.
 */
@Service
public class GeminiByokService {

    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    private static final String EMBEDDING_MODEL = "gemini-embedding-001";
    private static final String CHAT_MODEL = "gemini-3.5-flash-lite";
    private static final int DIMENSIONS = 768;

    private final RestClient restClient = RestClient.create(BASE_URL);

    public List<float[]> embedAll(String apiKey, List<String> texts) {
        List<Map<String, Object>> requests = new ArrayList<>();
        for (String text : texts) {
            requests.add(Map.of(
                    "model", "models/" + EMBEDDING_MODEL,
                    "content", Map.of("parts", List.of(Map.of("text", text))),
                    "outputDimensionality", DIMENSIONS,
                    "taskType", "RETRIEVAL_DOCUMENT"));
        }

        JsonNode response = restClient.post()
                .uri("/models/" + EMBEDDING_MODEL + ":batchEmbedContents")
                .header("x-goog-api-key", apiKey)
                .body(Map.of("requests", requests))
                .retrieve()
                .body(JsonNode.class);

        List<float[]> embeddings = new ArrayList<>();
        for (JsonNode embedding : response.path("embeddings")) {
            embeddings.add(toFloatArray(embedding.path("values")));
        }
        return embeddings;
    }

    public float[] embedOne(String apiKey, String text) {
        JsonNode response = restClient.post()
                .uri("/models/" + EMBEDDING_MODEL + ":embedContent")
                .header("x-goog-api-key", apiKey)
                .body(Map.of(
                        "model", "models/" + EMBEDDING_MODEL,
                        "content", Map.of("parts", List.of(Map.of("text", text))),
                        "outputDimensionality", DIMENSIONS,
                        "taskType", "RETRIEVAL_QUERY"))
                .retrieve()
                .body(JsonNode.class);

        return toFloatArray(response.path("embedding").path("values"));
    }

    public String chat(String apiKey, String systemPrompt, String userPrompt) {
        JsonNode response = restClient.post()
                .uri("/models/" + CHAT_MODEL + ":generateContent")
                .header("x-goog-api-key", apiKey)
                .body(Map.of(
                        "systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                        "contents", List.of(Map.of(
                                "role", "user",
                                "parts", List.of(Map.of("text", userPrompt)))),
                        "generationConfig", Map.of("temperature", 0.2)))
                .retrieve()
                .body(JsonNode.class);

        return response.path("candidates").path(0)
                .path("content").path("parts").path(0)
                .path("text").asString("");
    }

    private float[] toFloatArray(JsonNode values) {
        float[] result = new float[values.size()];
        for (int i = 0; i < values.size(); i++) {
            result[i] = (float) values.path(i).asDouble();
        }
        return result;
    }
}
