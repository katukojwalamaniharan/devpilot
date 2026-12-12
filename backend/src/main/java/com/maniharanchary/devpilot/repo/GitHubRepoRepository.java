package com.maniharanchary.devpilot.repo;

import org.springframework.data.jpa.repository.JpaRepository;

public interface GitHubRepoRepository extends JpaRepository<GitHubRepo, Long> {

    boolean existsByGithubUrl(String githubUrl);
}