package com.maniharanchary.devpilot.indexing;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CodeChunkerTest {

    @Test
    void splitsContentIntoOverlappingChunks() {
        CodeChunker chunker = new CodeChunker();
        String content = "0123456789".repeat(250);

        List<CodeChunker.CodeChunk> chunks = chunker.chunk("Test.java", content);

        assertEquals(3, chunks.size());
        assertEquals("Test.java", chunks.get(0).filePath());
        assertEquals(0, chunks.get(0).chunkIndex());
        assertEquals(1, chunks.get(1).chunkIndex());
        assertEquals(2, chunks.get(2).chunkIndex());
        assertEquals(
                chunks.get(0).content().substring(850),
                chunks.get(1).content().substring(0, 150)
        );
    }
}