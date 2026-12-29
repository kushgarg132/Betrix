package com.example.backend.model;

import java.util.List;

/** What an invite link shows before you sit down. */
public record TablePreview(String id, String code, String hostName, long smallBlindAmount, long bigBlindAmount,
        int playerCount, int maxPlayers, boolean isYourGame, List<Guest> players) {

    public record Guest(String name, String avatar, boolean isBot) {
    }
}
