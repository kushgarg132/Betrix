package com.example.backend.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;

import java.time.OffsetDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class GameUpdate {
    private String gameId;
    private GameUpdateType type;
    private Object payload;
    private OffsetDateTime timestamp;

    public enum GameUpdateType {
        PLAYER_JOINED,
        GAME_STARTED,
        CARDS_DEALT,
        ROUND_STARTED,
        COMMUNITY_CARDS,
        PLAYER_ACTION,
        GAME_ENDED,
        CHAT_MESSAGE,
        TABLE_CLOSED,
        AUTO_OPTIONS,
        REACTION,
        CARDS_SHOWN,
        /** First on every stream: updates from here on arrive, so fetch the table now. */
        SUBSCRIBED
    }
}
