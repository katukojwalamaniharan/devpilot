package com.maniharanchary.devpilot.chat;

import java.util.List;

import com.maniharanchary.devpilot.repo.GitHubRepo;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ChatHistoryService {

    public static class ChatNotFoundException extends RuntimeException {
        public ChatNotFoundException(Long chatId) {
            super("Chat not found: " + chatId);
        }
    }

    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final JsonMapper jsonMapper;

    public ChatHistoryService(ChatSessionRepository sessionRepository,
                              ChatMessageRepository messageRepository,
                              JsonMapper jsonMapper) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.jsonMapper = jsonMapper;
    }

    public List<ChatSessionResponse> listSessions(GitHubRepo repo) {
        return sessionRepository.findByRepoOrderByUpdatedAtDesc(repo).stream()
                .map(ChatSessionResponse::from)
                .toList();
    }

    @Transactional
    public ChatSession createSession(GitHubRepo repo, String title) {
        String cleanTitle = (title == null || title.isBlank())
                ? "New chat"
                : truncate(title.trim(), 200);
        return sessionRepository.save(new ChatSession(repo, cleanTitle));
    }

    public ChatSession getSession(GitHubRepo repo, Long chatId) {
        return sessionRepository.findByIdAndRepo(chatId, repo)
                .orElseThrow(() -> new ChatNotFoundException(chatId));
    }

    public List<ChatMessageResponse> listMessages(ChatSession session) {
        return messageRepository.findBySessionOrderByCreatedAtAsc(session).stream()
                .map(message -> ChatMessageResponse.from(message, parseSources(message.getSourcesJson())))
                .toList();
    }

    @Transactional
    public ChatSession resolveSession(GitHubRepo repo, Long chatId, String question) {
        if (chatId == null) {
            return createSession(repo, truncate(question.trim(), 60));
        }
        return getSession(repo, chatId);
    }

    @Transactional
    public void saveExchange(ChatSession session, String question, ChatResponse response) {
        messageRepository.save(new ChatMessage(
                session, ChatMessage.Role.USER, question, null));
        messageRepository.save(new ChatMessage(
                session, ChatMessage.Role.ASSISTANT, response.answer(),
                jsonMapper.writeValueAsString(response.sources())));
        if ("New chat".equals(session.getTitle())) {
            session.rename(truncate(question.trim(), 60));
        } else {
            session.touch();
        }
        sessionRepository.save(session);
    }

    private List<ChatResponse.Source> parseSources(String sourcesJson) {
        if (sourcesJson == null || sourcesJson.isBlank()) {
            return List.of();
        }
        try {
            return jsonMapper.readValue(sourcesJson,
                    new TypeReference<List<ChatResponse.Source>>() {});
        } catch (RuntimeException exception) {
            return List.of();
        }
    }

    private String truncate(String text, int maxLength) {
        return text.length() <= maxLength ? text : text.substring(0, maxLength);
    }
}