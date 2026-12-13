package com.maniharanchary.devpilot.repo;

import java.time.Instant;

public record RepoResponse(
        Long id,
        String githubUrl,
        Instant createdAt
) {
}