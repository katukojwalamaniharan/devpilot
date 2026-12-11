package com.maniharanchary.devpilot.repo;

import jakarta.persistance.*;
import lombok.*;
import java.time.*;

@Entity
@Table(name = "github_repos")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GitHubRepo {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "github_url",nullable=false)
    private String githubUrl;

    @Column(name = "created_at",nullable = false,updatable = false)
    private Instant createdAt;

    public GitHubRepo(String githubUrl) {
        this.githubUrl = githubUrl;
        this.createdAt = Instant.now();
    }
}