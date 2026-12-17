package com.maniharanchary.devpilot.repo;

import java.util.List;
import java.util.Optional;

import com.maniharanchary.devpilot.auth.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GitHubRepoRepository extends JpaRepository<GitHubRepo, Long> {

    List<GitHubRepo> findByOwnerOrderByCreatedAtAsc(AppUser owner);

    boolean existsByGithubUrlAndOwner(String githubUrl, AppUser owner);

    Optional<GitHubRepo> findByIdAndOwner(Long id, AppUser owner);
}