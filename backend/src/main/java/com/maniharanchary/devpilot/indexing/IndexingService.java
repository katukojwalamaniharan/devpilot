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
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class IndexingService {

    private static final Logger log = LoggerFactory.getLogger(IndexingService.class);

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
        return indexRepo(repoId, null);
    }

    public IndexResult indexRepo(Long repoId, String accessToken) {
        List<RepoFile> repoFiles = fetchRepoFiles(repoId, accessToken);
        String indexRunId = UUID.randomUUID().toString();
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
                                "chunkIndex", chunk.chunkIndex(),
                                "indexRunId", indexRunId
                        )
                );

                documents.add(document);
            }
        }

        // Safe re-index: add the new chunks first. Only after every batch
        // succeeds do we delete the old chunks, so a failure midway never
        // destroys the previous working index.
        try {
            addInBatches(documents);
        } catch (RuntimeException exception) {
            vectorStore.delete("indexRunId == '" + indexRunId + "'");
            throw exception;
        }
        vectorStore.delete(
                "repoId == " + repoId + " and indexRunId != '" + indexRunId + "'");

        return new IndexResult(
                repoId,
                repoFiles.size(),
                documents.size(),
                totalCharacters
        );
    }

    // Gemini free tier allows 100 embedding requests per minute, and each
    // chunk is one request. Adding 40 chunks, then waiting 30 seconds,
    // keeps indexing safely below that limit for large repos.
    private void addInBatches(List<Document> documents) {
        int batchSize = 40;

        for (int start = 0; start < documents.size(); start += batchSize) {
            int end = Math.min(start + batchSize, documents.size());
            vectorStore.add(documents.subList(start, end));
            log.info("Indexed chunks {} of {}", end, documents.size());

            if (end < documents.size()) {
                try {
                    Thread.sleep(30_000);
                } catch (InterruptedException exception) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException("Indexing was interrupted", exception);
                }
            }
        }
    }

    public List<String> fetchFilePaths(Long repoId, String accessToken) {
        RepoCoordinates coordinates = resolveCoordinates(repoId);

        return gitHubClient.fetchFilePaths(
                        coordinates.owner(), coordinates.repoName(), accessToken).stream()
                .filter(this::isUsefulFile)
                .toList();
    }

    public List<RepoFile> fetchRepoFiles(Long repoId, String accessToken) {
        RepoCoordinates coordinates = resolveCoordinates(repoId);
        List<String> filePaths = fetchFilePaths(repoId, accessToken);

        List<RepoFile> repoFiles = new ArrayList<>();

        for (String filePath : filePaths) {
            String content = gitHubClient.fetchFileContent(
                    coordinates.owner(),
                    coordinates.repoName(),
                    filePath,
                    accessToken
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