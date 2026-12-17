package com.maniharanchary.devpilot.chat;

import java.time.Instant;

public record ChatSessionResponse(
        Long id,
        String title,
        Instant createdAt,
        Instant updatedAt
) {
    public static ChatSessionResponse from(ChatSession session) {
        return new ChatSessionResponse(
                session.getId(),
                session.getTitle(),
                session.getCreatedAt(),
                session.getUpdatedAt()
        );
    }
}