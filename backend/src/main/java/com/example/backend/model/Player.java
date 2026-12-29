package com.example.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// Live updates send this class as plain JSON, where Lombok's isBot() would become "bot": the @JsonProperty
// names keep the flags identical to the GraphQL schema.
@Data
@NoArgsConstructor
public class Player {
    private String id;
    private String name;
    private String username;
    private List<Card> hand;
    private long chips;
    @JsonProperty("isActive")
    private boolean isActive;
    private long currentBet;
    private boolean hasFolded;
    private long lastWinAmount; // Amount won in the last hand
    @JsonProperty("isSittingOut")
    private boolean isSittingOut;
    private HandResult bestHand; // Best hand for the player
    private long timeBankMs;
    @JsonProperty("isBot")
    private boolean isBot = false;
    private String botDifficulty;
    // Left the table mid-hand: stays seated (folded) until the hand ends, because the chips they put in
    // this round are still part of the pot calculation. Removed by Game.removeLeavingPlayers().
    private boolean leaving;

    public Player(String name, String username, long initialChips) {
        this.id = UUID.randomUUID().toString();
        this.name = name;
        this.username = username;
        this.chips = initialChips;
        this.hand = new ArrayList<>();
        this.isActive = true;
        this.currentBet = 0;
        this.hasFolded = false;
        this.lastWinAmount = 0;
        this.bestHand = null;
        this.timeBankMs = 60000; // 60 seconds time bank
    }

    public Player(Player player) {
        this.id = player.getId() != null ? player.getId() : UUID.randomUUID().toString();
        this.name = player.getName();
        this.username = player.getUsername();
        this.chips = player.getChips();
        this.hand = player.getHand() != null ? new ArrayList<>(player.getHand()) : new ArrayList<>();
        this.isActive = player.isActive();
        this.currentBet = player.getCurrentBet();
        this.hasFolded = player.isHasFolded();
        this.lastWinAmount = player.getLastWinAmount();
        this.bestHand = player.getBestHand();
        this.isSittingOut = player.isSittingOut();
        this.timeBankMs = player.getTimeBankMs();
        this.isBot = player.isBot();
        this.botDifficulty = player.getBotDifficulty();
        this.leaving = player.isLeaving();
    }

    public void hideDetails() {
        this.hand = new ArrayList<>();
        this.bestHand = null; // the evaluated best hand includes the hole cards
    }

    public void reset() {
        this.hand.clear();
        this.currentBet = 0;
        this.hasFolded = false;
        this.isActive = true;
        this.lastWinAmount = 0;
        this.bestHand = null;
    }

    public void addCard(Card card) {
        if (card == null) {
            throw new IllegalArgumentException("Cannot add null card to hand");
        }
        hand.add(card);
    }

    public void placeBet(long amount) {
        if (amount < 0) {
            throw new IllegalArgumentException("Bet amount must be positive");
        }
        if (amount > chips) {
            throw new IllegalArgumentException("Insufficient chips");
        }
        chips -= amount;
        currentBet += amount;
    }

    /** Chips nobody called come back out of the pot. */
    public void takeBack(long amount) {
        chips += amount;
        currentBet -= amount;
    }

    public void awardPot(long amount) {
        if (amount < 0) {
            throw new IllegalArgumentException("Award amount cannot be negative");
        }
        chips += amount;
        lastWinAmount = amount;
    }

    /**
     * Check if the player is all-in (has no chips left)
     * 
     * @return true if player has no chips left
     */
    @JsonProperty("isAllIn")
    public boolean isAllIn() {
        return isActive() && !hasFolded && chips == 0;
    }
}