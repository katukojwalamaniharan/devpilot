package com.maniharanchary.devpilot.repo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CreateRepoRequest
        (
            @NotBlank(
                    message = "GitHub URL is required"
            )
            @Pattern(
                    regexp = "^https://github\\.com/[^/\\s]+/[^/\\s]+/?$",
                    message = "Enter a valid GitHub repository URL"
            )
            String githubUrl
        ) {

}