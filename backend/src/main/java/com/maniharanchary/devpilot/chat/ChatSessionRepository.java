package com.maniharanchary.devpilot.chat;

import java.util.List;
import java.util.Optional;

import com.maniharanchary.devpilot.repo.GitHubRepo;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatSessionRepository extends JpaRepository<ChatSession, Long> {

    List<ChatSession> findByRepoOrderByUpdatedAtDesc(GitHubRepo repo);

    Optional<ChatSession> findByIdAndRepo(Long id, GitHubRepo repo);
}