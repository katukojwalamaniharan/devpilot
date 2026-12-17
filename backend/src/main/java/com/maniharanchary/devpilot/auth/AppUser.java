package com.maniharanchary.devpilot.auth;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "app_users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "github_id", nullable = false, unique = true)
    private Long githubId;

    @Column(nullable = false)
    private String login;

    private String name;

    @Column(name = "avatar_url", length = 1000)
    private String avatarUrl;

    @Column(name = "profile_url", length = 1000)
    private String profileUrl;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public AppUser(Long githubId, String login, String name, String avatarUrl, String profileUrl) {
        this.githubId = githubId;
        this.login = login;
        this.name = name;
        this.avatarUrl = avatarUrl;
        this.profileUrl = profileUrl;
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    public void updateProfile(String login, String name, String avatarUrl, String profileUrl) {
        this.login = login;
        this.name = name;
        this.avatarUrl = avatarUrl;
        this.profileUrl = profileUrl;
        this.updatedAt = Instant.now();
    }
}