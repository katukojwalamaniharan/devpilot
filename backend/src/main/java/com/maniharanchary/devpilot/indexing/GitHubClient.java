package com.maniharanchary.devpilot.indexing;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;

@Component
public class GitHubClient {

    private final RestClient restClient;

    public GitHubClient(RestClient.Builder builder) {
        this.restClient = builder
                .baseUrl("https://api.github.com")
                .defaultHeader("Accept", "application/vnd.github+json")
                .defaultHeader("User-Agent", "DevPilot")
                .build();
    }

    public List<String> fetchFilePaths(String owner, String repo) {
        RepoResponse repoResponse = restClient.get()
                .uri("/repos/{owner}/{repo}", owner, repo)
                .retrieve()
                .body(RepoResponse.class);

        if (repoResponse == null || repoResponse.defaultBranch() == null
                || repoResponse.defaultBranch().isBlank()) {
            throw new IllegalStateException("Could not find the default branch from GitHub");
        }

        TreeResponse treeResponse = restClient.get()
                .uri("/repos/{owner}/{repo}/git/trees/{branch}?recursive=1",
                        owner, repo, repoResponse.defaultBranch())
                .retrieve()
                .body(TreeResponse.class);

        if (treeResponse == null || treeResponse.tree() == null) {
            throw new IllegalStateException("Could not fetch the file tree from GitHub");
        }

        return treeResponse.tree().stream()
                .filter(item -> "blob".equals(item.type()))
                .map(TreeItem::path)
                .toList();
    }

    public String fetchFileContent(String owner, String repo, String path) {
        String content = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .pathSegment("repos", owner, repo, "contents")
                        .path("/" + path)
                        .build())
                .header("Accept", "application/vnd.github.raw+json")
                .retrieve()
                .body(String.class);

        if (content == null) {
            return "";
        }

        return content;
    }

    private record RepoResponse(
            @JsonProperty("default_branch") String defaultBranch
    ) {
    }

    private record TreeResponse(List<TreeItem> tree) {
    }

    private record TreeItem(String path, String type) {
    }
}