package com.example.backend.entity;

import com.example.backend.model.NightRecord;
import com.example.backend.model.NightResult;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** A finished game. Its id is the game's id, so a table can only be recorded once. */
@Data
@Document(collection = "nights")
@CompoundIndex(def = "{'clubId': 1, 'endedAt': -1}", name = "clubId_endedAt")
public class Night {
    @Id
    private String id;
    private String clubId; // null: not a club night
    private String hostUsername;
    private OffsetDateTime startedAt;
    private OffsetDateTime endedAt;
    private long smallBlindAmount;
    private long bigBlindAmount;
    private NightRecord record;
    private List<NightResult> results = new ArrayList<>(); // best first
    private String nextGameId; // the table opened with "Play again"

    public Optional<NightResult> resultOf(String username) {
        return results.stream().filter(r -> r.getUsername().equals(username)).findFirst();
    }

    public long people() {
        return results.stream().filter(r -> !r.bot()).count();
    }

    /** Moves a guest's line and host role to an account; two lines of one person become one. */
    public void renamePlayer(String from, String to) {
        if (from.equals(hostUsername)) {
            hostUsername = to;
        }
        resultOf(from).ifPresent(guest -> resultOf(to).ifPresentOrElse(own -> {
            own.add(guest);
            results.remove(guest);
        }, () -> guest.setUsername(to)));
        sortResults();
    }

    public void sortResults() {
        results.sort((a, b) -> Long.compare(b.net(), a.net()));
    }
}
