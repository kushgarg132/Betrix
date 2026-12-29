package com.example.backend.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** One person's account for the night. It outlives their seat: chips is what they took away when they left. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class LedgerEntry {
    private String name;
    private String avatar;
    private long buyIns;
    private long chips;
    private int handsPlayed;
    private int handsWon;

    public LedgerEntry(String name, String avatar, long buyIns, long chips) {
        this(name, avatar, buyIns, chips, 0, 0);
    }

    public LedgerEntry(LedgerEntry e) {
        this(e.name, e.avatar, e.buyIns, e.chips, e.handsPlayed, e.handsWon);
    }
}
