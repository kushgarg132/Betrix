package com.example.backend.model;

import com.example.backend.security.PlayerIdentity;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.mongodb.core.index.Indexed;

/** One player's line in the recap. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class NightResult {
    @Indexed
    private String username;
    private String name;
    private String avatar;
    private long buyIns;
    private long chips;
    private int handsPlayed;
    private int handsWon;

    public NightResult(NightResult r) {
        this(r.username, r.name, r.avatar, r.buyIns, r.chips, r.handsPlayed, r.handsWon);
    }

    public long net() {
        return chips - buyIns;
    }

    public boolean bot() {
        return PlayerIdentity.isBot(username);
    }

    /** The same person under two names, for example as a guest first and then signed in. */
    public void add(NightResult other) {
        buyIns += other.buyIns;
        chips += other.chips;
        handsPlayed += other.handsPlayed;
        handsWon += other.handsWon;
    }
}
