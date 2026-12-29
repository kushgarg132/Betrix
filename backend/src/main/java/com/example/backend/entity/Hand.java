package com.example.backend.entity;

import com.example.backend.model.Card;
import com.example.backend.model.HandAction;
import com.example.backend.model.HandPlayer;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** A finished hand with everyone's cards. Never hand one out as it is: see TableLifeResolver for what a reader may see. */
@Data
@Document(collection = "hands")
@CompoundIndex(name = "gameId_number", def = "{'gameId': 1, 'number': -1}")
public class Hand {
    public static final int KEPT_SECONDS = 90 * 24 * 3600;

    @Id
    private String id; // gameId:number, so a hand is stored once
    private String gameId;
    private int number;
    @Indexed(name = "endedAt_ttl", expireAfterSeconds = KEPT_SECONDS)
    private OffsetDateTime endedAt;
    private List<Card> board = new ArrayList<>();
    private long pot;
    private List<HandPlayer> players = new ArrayList<>();
    private List<HandAction> actions = new ArrayList<>();

    public static String id(String gameId, int number) {
        return gameId + ":" + number;
    }

    public Optional<HandPlayer> player(String username) {
        return players.stream().filter(p -> p.getUsername().equals(username)).findFirst();
    }
}
