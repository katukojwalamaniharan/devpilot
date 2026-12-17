package com.maniharanchary.devpilot.repo;

import java.util.List;

import com.maniharanchary.devpilot.auth.AppUser;
import org.springframework.stereotype.Service;

@Service
public class GitHubRepoService {

    private final GitHubRepoRepository repository;

    public GitHubRepoService(GitHubRepoRepository repository) {
        this.repository = repository;
    }

    public GitHubRepo addRepo(String githubUrl, AppUser owner) {
        String trimmedUrl = githubUrl.trim()
                .replaceAll("/$", "")
                .replaceAll("(?i)\\.git$", "")
                .toLowerCase();

        if (repository.existsByGithubUrlAndOwner(trimmedUrl, owner)) {
            throw new DuplicateRepoException(trimmedUrl);
        }

        return repository.save(new GitHubRepo(trimmedUrl, owner));
    }

    public List<GitHubRepo> listRepos(AppUser owner) {
        return repository.findByOwnerOrderByCreatedAtAsc(owner);
    }

    public GitHubRepo getOwnedRepo(Long repoId, AppUser owner) {
        return repository.findByIdAndOwner(repoId, owner)
                .orElseThrow(() -> new RepoNotFoundException(repoId));
    }
}