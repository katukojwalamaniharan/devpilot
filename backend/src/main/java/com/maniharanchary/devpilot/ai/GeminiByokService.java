package com.maniharanchary.devpilot.ai;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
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

        JsonNode response;
        try {
            response = restClient.post()
                .uri("/models/" + EMBEDDING_MODEL + ":batchEmbedContents")
                .header("x-goog-api-key", normalize(apiKey))
                .body(Map.of("requests", requests))
                .retrieve()
                .body(JsonNode.class);
        } catch (HttpClientErrorException exception) {
            throw friendlyKeyError(exception);
        }

        List<float[]> embeddings = new ArrayList<>();
        for (JsonNode embedding : response.path("embeddings")) {
            embeddings.add(toFloatArray(embedding.path("values")));
        }
        return embeddings;
    }

    public float[] embedOne(String apiKey, String text) {
        JsonNode response;
        try {
            response = restClient.post()
                .uri("/models/" + EMBEDDING_MODEL + ":embedContent")
                .header("x-goog-api-key", normalize(apiKey))
                .body(Map.of(
                        "model", "models/" + EMBEDDING_MODEL,
                        "content", Map.of("parts", List.of(Map.of("text", text))),
                        "outputDimensionality", DIMENSIONS,
                        "taskType", "RETRIEVAL_QUERY"))
                .retrieve()
                .body(JsonNode.class);
        } catch (HttpClientErrorException exception) {
            throw friendlyKeyError(exception);
        }

        return toFloatArray(response.path("embedding").path("values"));
    }

    public String chat(String apiKey, String systemPrompt, String userPrompt) {
        JsonNode response;
        try {
            response = restClient.post()
                .uri("/models/" + CHAT_MODEL + ":generateContent")
                .header("x-goog-api-key", normalize(apiKey))
                .body(Map.of(
                        "systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                        "contents", List.of(Map.of(
                                "role", "user",
                                "parts", List.of(Map.of("text", userPrompt)))),
                        "generationConfig", Map.of("temperature", 0.2)))
                .retrieve()
                .body(JsonNode.class);
        } catch (HttpClientErrorException exception) {
            throw friendlyKeyError(exception);
        }

        return response.path("candidates").path(0)
                .path("content").path("parts").path(0)
                .path("text").asString("");
    }


    // Users sometimes paste the key with surrounding quotes or spaces.
    private String normalize(String apiKey) {
        String key = apiKey == null ? "" : apiKey.trim();
        if (key.length() > 1
                && ((key.startsWith("\"") && key.endsWith("\""))
                || (key.startsWith("'") && key.endsWith("'")))) {
            key = key.substring(1, key.length() - 1).trim();
        }
        return key;
    }

    private IllegalStateException friendlyKeyError(HttpClientErrorException exception) {
        if (exception.getStatusCode().value() == 401
                || exception.getStatusCode().value() == 403) {
            return new IllegalStateException(
                    "Your Gemini API key was rejected by Google. "
                    + "Create a fresh key in Google AI Studio (Settings has the steps), "
                    + "paste it again, or remove your key to use the shared key.");
        }
        return new IllegalStateException(
                "Gemini request failed: " + exception.getStatusCode());
    }

    private float[] toFloatArray(JsonNode values) {
        float[] result = new float[values.size()];
        for (int i = 0; i < values.size(); i++) {
            result[i] = (float) values.path(i).asDouble();
        }
        return result;
    }
}
