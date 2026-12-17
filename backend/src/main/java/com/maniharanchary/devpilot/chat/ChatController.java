package com.maniharanchary.devpilot.chat;

import java.util.Map;

import com.maniharanchary.devpilot.auth.AppUser;
import com.maniharanchary.devpilot.auth.AppUserService;
import com.maniharanchary.devpilot.repo.GitHubRepoService;
import com.maniharanchary.devpilot.repo.RepoNotFoundException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/repos")
public class ChatController {

    private final ChatService chatService;
    private final GitHubRepoService gitHubRepoService;
    private final AppUserService appUserService;

    public ChatController(ChatService chatService,
                          GitHubRepoService gitHubRepoService,
                          AppUserService appUserService) {
        this.chatService = chatService;
        this.gitHubRepoService = gitHubRepoService;
        this.appUserService = appUserService;
    }

    @PostMapping("/{id}/chat")
    public ChatResponse chat(@AuthenticationPrincipal OAuth2User oauthUser,
                             @PathVariable Long id,
                             @Valid @RequestBody ChatRequest request) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);
        gitHubRepoService.getOwnedRepo(id, owner);

        return chatService.ask(id, request.question());
    }

    @ExceptionHandler(RepoNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleRepoNotFound(
            RepoNotFoundException exception) {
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