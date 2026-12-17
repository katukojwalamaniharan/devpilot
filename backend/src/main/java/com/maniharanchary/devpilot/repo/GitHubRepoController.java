package com.maniharanchary.devpilot.repo;

import java.util.List;
import java.util.Map;

import com.maniharanchary.devpilot.auth.AppUser;
import com.maniharanchary.devpilot.auth.AppUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/repos")
public class GitHubRepoController {

    private final GitHubRepoService service;
    private final AppUserService appUserService;

    public GitHubRepoController(GitHubRepoService service, AppUserService appUserService) {
        this.service = service;
        this.appUserService = appUserService;
    }

    @GetMapping
    public List<RepoResponse> listRepos(@AuthenticationPrincipal OAuth2User oauthUser) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);

        return service.listRepos(owner).stream()
                .map(repo -> new RepoResponse(
                        repo.getId(),
                        repo.getGithubUrl(),
                        repo.getCreatedAt()))
                .toList();
    }

    @PostMapping
    public ResponseEntity<RepoResponse> createRepo(
            @AuthenticationPrincipal OAuth2User oauthUser,
            @Valid @RequestBody CreateRepoRequest request) {
        AppUser owner = appUserService.syncCurrentUser(oauthUser);
        GitHubRepo saved = service.addRepo(request.githubUrl(), owner);

        RepoResponse response = new RepoResponse(
                saved.getId(),
                saved.getGithubUrl(),
                saved.getCreatedAt());

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @ExceptionHandler(DuplicateRepoException.class)
    public ResponseEntity<Map<String, String>> handleDuplicate(
            DuplicateRepoException ex) {
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(Map.of("error", "Repository already saved"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(
            MethodArgumentNotValidException ex) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("error", "Enter a valid GitHub repository URL"));
    }
}