package com.maniharanchary.devpilot.indexing;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class CodeChunker {

    private static final int CHUNK_SIZE = 1000;
    private static final int OVERLAP = 150;

    public List<CodeChunk> chunk(String filePath, String content) {
        List<CodeChunk> chunks = new ArrayList<>();

        // Prefix count of newlines so each chunk's line range is O(1).
        int[] newlinesBefore = new int[content.length() + 1];
        for (int i = 0; i < content.length(); i++) {
            newlinesBefore[i + 1] = newlinesBefore[i] + (content.charAt(i) == '\n' ? 1 : 0);
        }

        int start = 0;
        int chunkIndex = 0;

        while (start < content.length()) {
            int end = Math.min(start + CHUNK_SIZE, content.length());

            if (end < content.length()) {
                int lastNewLine = content.lastIndexOf('\n', end);

                if (lastNewLine > start + 500) {
                    end = lastNewLine;
                }
            }

            String chunkText = content.substring(start, end).trim();

            if (!chunkText.isBlank()) {
                int startLine = newlinesBefore[start] + 1;
                int endLine = newlinesBefore[Math.max(start, end - 1)] + 1;
                chunks.add(new CodeChunk(filePath, chunkIndex, chunkText, startLine, endLine));
                chunkIndex++;
            }

            if (end == content.length()) {
                break;
            }

            start = Math.max(end - OVERLAP, start + 1);
        }

        return chunks;
    }

    public record CodeChunk(String filePath, int chunkIndex, String content,
                            int startLine, int endLine) {
    }
}