package com.example.backend.model;

import lombok.Data;
import lombok.NoArgsConstructor;

/** What the recap will tell about the night, kept up to date hand by hand. */
@Data
@NoArgsConstructor
public class NightRecord {
    private int hands; // finished hands
    private long biggestPot;
    private String biggestPotBy;
    private HandResult bestHand; // shown at a showdown; never one that won because everyone folded
    private String bestHandBy;

    public NightRecord(NightRecord r) {
        this.hands = r.hands;
        this.biggestPot = r.biggestPot;
        this.biggestPotBy = r.biggestPotBy;
        this.bestHand = r.bestHand;
        this.bestHandBy = r.bestHandBy;
    }
}
