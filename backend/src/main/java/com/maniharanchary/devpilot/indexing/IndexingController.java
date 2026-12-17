package com.maniharanchary.devpilot.indexing;

import java.util.Map;

import com.maniharanchary.devpilot.auth.AppUser;
import com.maniharanchary.devpilot.auth.AppUserService;
import com.maniharanchary.devpilot.repo.GitHubRepoService;
import com.maniharanchary.devpilot.repo.RepoNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/repos")
public class IndexingController {

    private final IndexingService indexingService;
    private final GitHubRepoService gitHubRepoService;
    private final AppUserService appUserService;

    public IndexingController(IndexingService indexingService,
                              GitHubRepoService gitHubRepoService,
                              AppUserService appUserService) {
        this.indexingService = indexingService;
        this.gitHubRepoService = gitHubRepoService;
        this.appUserService = appUserService;
    }

    @PostMapping("/{id}/index")
    public IndexingService.IndexResult indexRepo(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @PathVariable Long id) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);
        gitHubRepoService.getOwnedRepo(id, owner);

        return indexingService.indexRepo(id);
    }

    @ExceptionHandler(RepoNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleRepoNotFound(
            RepoNotFoundException exception) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", exception.getMessage()));
    }
}