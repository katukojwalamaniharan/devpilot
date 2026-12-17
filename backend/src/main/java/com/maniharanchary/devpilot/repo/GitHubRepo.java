package com.maniharanchary.devpilot.repo;

import java.time.Instant;

import com.maniharanchary.devpilot.auth.AppUser;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "github_repos")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GitHubRepo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "github_url", nullable = false)
    private String githubUrl;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id")
    private AppUser owner;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public GitHubRepo(String githubUrl, AppUser owner) {
        this.githubUrl = githubUrl;
        this.owner = owner;
        this.createdAt = Instant.now();
    }

    public void assignOwner(AppUser owner) {
        this.owner = owner;
    }
}