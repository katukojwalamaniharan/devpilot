package com.maniharanchary.devpilot.chat;

import java.time.Instant;
import java.util.List;

public record ChatMessageResponse(
        Long id,
        String role,
        String content,
        List<ChatResponse.Source> sources,
        Instant createdAt
) {
    public static ChatMessageResponse from(ChatMessage message,
                                           List<ChatResponse.Source> sources) {
        return new ChatMessageResponse(
                message.getId(),
                message.getRole().name(),
                message.getContent(),
                sources,
                message.getCreatedAt()
        );
    }
}