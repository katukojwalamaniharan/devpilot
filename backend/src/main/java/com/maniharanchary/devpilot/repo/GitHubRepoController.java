package com.maniharanchary.devpilot.repo;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/repos")
@CrossOrigin(origins = "http://localhost:5173")
public class GitHubRepoController {

    private final GitHubRepoService service;

    public GitHubRepoController(GitHubRepoService service) {
        this.service = service;
    }

    @GetMapping
    public List<RepoResponse> listRepos() {
        List<RepoResponse> responses = new ArrayList<>();

        for (GitHubRepo repo : service.listRepos()) {
            responses.add(new RepoResponse(
                    repo.getId(),
                    repo.getGithubUrl(),
                    repo.getCreatedAt()
            ));
        }

        return responses;
    }

    @PostMapping
    public ResponseEntity<RepoResponse> createRepo(
            @Valid @RequestBody CreateRepoRequest request
    ) {
        GitHubRepo saved = service.addRepo(request.githubUrl());

        RepoResponse response = new RepoResponse(
                saved.getId(),
                saved.getGithubUrl(),
                saved.getCreatedAt()
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
    @ExceptionHandler(DuplicateRepoException.class)
    public ResponseEntity<Map<String, String>> handleDuplicate(
            DuplicateRepoException ex
    ) {
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(Map.of("error", "Repository already saved"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(
            MethodArgumentNotValidException ex
    ) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of("error", "Enter a valid GitHub repository URL"));
    }
}