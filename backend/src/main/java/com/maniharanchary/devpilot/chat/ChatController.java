package com.maniharanchary.devpilot.chat;

import java.util.List;
import java.util.Map;

import com.maniharanchary.devpilot.auth.AppUser;
import com.maniharanchary.devpilot.auth.AppUserService;
import com.maniharanchary.devpilot.repo.GitHubRepo;
import com.maniharanchary.devpilot.repo.GitHubRepoService;
import com.maniharanchary.devpilot.repo.RepoNotFoundException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/repos")
public class ChatController {

    private final ChatService chatService;
    private final ChatHistoryService chatHistoryService;
    private final GitHubRepoService gitHubRepoService;
    private final AppUserService appUserService;

    public ChatController(ChatService chatService,
                          ChatHistoryService chatHistoryService,
                          GitHubRepoService gitHubRepoService,
                          AppUserService appUserService) {
        this.chatService = chatService;
        this.chatHistoryService = chatHistoryService;
        this.gitHubRepoService = gitHubRepoService;
        this.appUserService = appUserService;
    }

    @GetMapping("/{id}/chats")
    public List<ChatSessionResponse> listChats(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable Long id) {
        GitHubRepo repo = ownedRepo(oauthUser, id);
        return chatHistoryService.listSessions(repo);
    }

    @PostMapping("/{id}/chats")
    public ChatSessionResponse createChat(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable Long id) {
        GitHubRepo repo = ownedRepo(oauthUser, id);
        ChatSession session = chatHistoryService.createSession(repo, "New chat");
        return ChatSessionResponse.from(session);
    }

    @GetMapping("/{id}/chats/{chatId}/messages")
    public List<ChatMessageResponse> listMessages(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable Long id,
            @PathVariable Long chatId) {
        GitHubRepo repo = ownedRepo(oauthUser, id);
        ChatSession session = chatHistoryService.getSession(repo, chatId);
        return chatHistoryService.listMessages(session);
    }

    @PostMapping("/{id}/chat")
    public AskResponse chat(@AuthenticationPrincipal OAuth2User oauthUser,
                            @PathVariable Long id,
                            @RequestHeader(value = "X-Gemini-Api-Key", required = false)
                            String geminiApiKey,
                            @Valid @RequestBody ChatRequest request) {
        GitHubRepo repo = ownedRepo(oauthUser, id);
        if (request.chatId() != null) {
            chatHistoryService.getSession(repo, request.chatId());
        }
        ChatResponse response = chatService.ask(id, request.question(), geminiApiKey);
        ChatSession session = chatHistoryService.resolveSession(
                repo, request.chatId(), request.question());
        chatHistoryService.saveExchange(session, request.question(), response);
        return new AskResponse(session.getId(), response.answer(), response.sources());
    }

    private GitHubRepo ownedRepo(OAuth2User oauthUser, Long repoId) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);
        return gitHubRepoService.getOwnedRepo(repoId, owner);
    }

    @ExceptionHandler({RepoNotFoundException.class,
            ChatHistoryService.ChatNotFoundException.class})
    public ResponseEntity<Map<String, String>> handleNotFound(RuntimeException exception) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", exception.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(
            MethodArgumentNotValidException exception) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "error",
                        "Question is required and must be 1000 characters or less"
                ));
    }
}