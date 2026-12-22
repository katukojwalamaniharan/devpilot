package com.maniharanchary.devpilot.indexing;

import java.util.Map;

import com.maniharanchary.devpilot.auth.AppUser;
import com.maniharanchary.devpilot.auth.AppUserService;
import com.maniharanchary.devpilot.repo.GitHubRepoService;
import com.maniharanchary.devpilot.repo.RepoNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestController
@RequestMapping("/api/repos")
public class IndexingController {

    private static final Logger log = LoggerFactory.getLogger(IndexingController.class);

    private final IndexingService indexingService;
    private final GitHubRepoService gitHubRepoService;
    private final AppUserService appUserService;
    private final OAuth2AuthorizedClientService authorizedClientService;

    public IndexingController(IndexingService indexingService,
                              GitHubRepoService gitHubRepoService,
                              AppUserService appUserService,
                              OAuth2AuthorizedClientService authorizedClientService) {
        this.indexingService = indexingService;
        this.gitHubRepoService = gitHubRepoService;
        this.appUserService = appUserService;
        this.authorizedClientService = authorizedClientService;
    }

    @PostMapping("/{id}/index")
    public IndexingService.IndexResult indexRepo(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @RequestHeader(value = "X-Gemini-Api-Key", required = false) String geminiApiKey,
            @PathVariable Long id) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);
        gitHubRepoService.getOwnedRepo(id, owner);

        OAuth2AuthorizedClient authorizedClient = authorizedClientService
                .loadAuthorizedClient("github", oauthUser.getName());
        String accessToken = authorizedClient == null
                ? null
                : authorizedClient.getAccessToken().getTokenValue();
        return indexingService.indexRepo(id, accessToken, geminiApiKey);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleIndexingError(Exception exception) {
        log.error("Indexing failed", exception);
        String message = exception.getMessage();
        if (message != null && (message.contains("401 UNAUTHENTICATED")
                || message.contains("ACCESS_TOKEN_TYPE_UNSUPPORTED")
                || message.contains("API key not valid"))) {
            message = "The Gemini API key was rejected by Google. "
                    + "Add your own free key in Settings (steps are there), "
                    + "or try again later.";
        }
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error",
                        "Indexing failed: " + (message == null ? exception.getClass().getSimpleName() : message)));
    }

    @ExceptionHandler(RepoNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleRepoNotFound(
            RepoNotFoundException exception) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", exception.getMessage()));
    }
}