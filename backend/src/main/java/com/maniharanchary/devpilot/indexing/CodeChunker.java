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
                chunks.add(new CodeChunk(filePath, chunkIndex, chunkText));
                chunkIndex++;
            }

            if (end == content.length()) {
                break;
            }

            start = Math.max(end - OVERLAP, start + 1);
        }

        return chunks;
    }

    public record CodeChunk(String filePath, int chunkIndex, String content) {
    }
}