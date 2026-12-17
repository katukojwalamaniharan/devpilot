package com.maniharanchary.devpilot.chat;

import java.util.List;

public record AskResponse(
        Long chatId,
        String answer,
        List<ChatResponse.Source> sources
) {
}