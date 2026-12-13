package com.maniharanchary.devpilot.indexing;

import com.maniharanchary.devpilot.repo.GitHubRepo;
import com.maniharanchary.devpilot.repo.GitHubRepoRepository;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class IndexingService {

    private final GitHubRepoRepository repoRepository;
    private final GitHubClient gitHubClient;
    private final CodeChunker codeChunker;
    private final VectorStore vectorStore;

    public IndexingService(GitHubRepoRepository repoRepository,
                           GitHubClient gitHubClient,
                           CodeChunker codeChunker,
                           VectorStore vectorStore) {
        this.repoRepository = repoRepository;
        this.gitHubClient = gitHubClient;
        this.codeChunker = codeChunker;
        this.vectorStore = vectorStore;
    }

    public IndexResult indexRepo(Long repoId) {
        List<RepoFile> repoFiles = fetchRepoFiles(repoId);
        List<Document> documents = new ArrayList<>();
        int totalCharacters = 0;

        for (RepoFile repoFile : repoFiles) {
            totalCharacters += repoFile.content().length();

            List<CodeChunker.CodeChunk> chunks = codeChunker.chunk(
                    repoFile.path(),
                    repoFile.content()
            );

            for (CodeChunker.CodeChunk chunk : chunks) {
                Document document = new Document(
                        chunk.content(),
                        Map.of(
                                "repoId", repoId,
                                "filePath", chunk.filePath(),
                                "chunkIndex", chunk.chunkIndex()
                        )
                );

                documents.add(document);
            }
        }

        vectorStore.delete("repoId == " + repoId);

        if (!documents.isEmpty()) {
            vectorStore.add(documents);
        }

        return new IndexResult(
                repoId,
                repoFiles.size(),
                documents.size(),
                totalCharacters
        );
    }

    public List<String> fetchFilePaths(Long repoId) {
        RepoCoordinates coordinates = resolveCoordinates(repoId);

        return gitHubClient.fetchFilePaths(coordinates.owner(), coordinates.repoName()).stream()
                .filter(this::isUsefulFile)
                .toList();
    }

    public List<RepoFile> fetchRepoFiles(Long repoId) {
        RepoCoordinates coordinates = resolveCoordinates(repoId);
        List<String> filePaths = fetchFilePaths(repoId);

        List<RepoFile> repoFiles = new ArrayList<>();

        for (String filePath : filePaths) {
            String content = gitHubClient.fetchFileContent(
                    coordinates.owner(),
                    coordinates.repoName(),
                    filePath
            );

            if (!content.isBlank()) {
                repoFiles.add(new RepoFile(filePath, content));
            }
        }

        return repoFiles;
    }

    private RepoCoordinates resolveCoordinates(Long repoId) {
        GitHubRepo repo = repoRepository.findById(repoId)
                .orElseThrow(() -> new IllegalArgumentException("Repo not found: " + repoId));

        String path = URI.create(repo.getGithubUrl()).getPath();
        String[] parts = path.split("/");

        if (parts.length != 3) {
            throw new IllegalArgumentException("Invalid GitHub repo URL: " + repo.getGithubUrl());
        }

        String owner = parts[1];
        String repoName = parts[2].replace(".git", "");

        return new RepoCoordinates(owner, repoName);
    }

    private boolean isUsefulFile(String path) {
        String lowerPath = path.toLowerCase();

        if (lowerPath.startsWith(".idea/")
                || lowerPath.startsWith("node_modules/")
                || lowerPath.contains("/node_modules/")
                || lowerPath.startsWith("target/")
                || lowerPath.contains("/target/")
                || lowerPath.startsWith("dist/")
                || lowerPath.contains("/dist/")
                || lowerPath.contains("/.git/")) {
            return false;
        }

        if (lowerPath.endsWith("package-lock.json")
                || lowerPath.endsWith("yarn.lock")
                || lowerPath.endsWith("pnpm-lock.yaml")) {
            return false;
        }

        return lowerPath.endsWith(".java")
                || lowerPath.endsWith(".js")
                || lowerPath.endsWith(".jsx")
                || lowerPath.endsWith(".ts")
                || lowerPath.endsWith(".tsx")
                || lowerPath.endsWith(".md")
                || lowerPath.endsWith(".properties")
                || lowerPath.endsWith(".yml")
                || lowerPath.endsWith(".yaml")
                || lowerPath.endsWith(".xml")
                || lowerPath.endsWith(".json")
                || lowerPath.endsWith(".html")
                || lowerPath.endsWith(".css")
                || lowerPath.endsWith(".sql")
                || lowerPath.endsWith(".txt")
                || lowerPath.endsWith("dockerfile");
    }

    public record IndexResult(Long repoId,
                              int fileCount,
                              int chunkCount,
                              int totalCharacters) {
    }

    public record RepoFile(String path, String content) {
    }

    private record RepoCoordinates(String owner, String repoName) {
    }
}