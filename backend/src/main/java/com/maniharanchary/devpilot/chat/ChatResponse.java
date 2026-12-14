package com.maniharanchary.devpilot.chat;

import java.util.List;

public record ChatResponse(
        String answer,
        List<Source> sources
) {
    public record Source(
            String filePath,
            Integer chunkIndex
    ) {
    }
}