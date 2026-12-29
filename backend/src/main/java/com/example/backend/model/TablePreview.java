package com.example.backend.model;

import com.example.backend.entity.Game;

import java.util.List;

/** What an invite link shows before you sit down. */
public record TablePreview(String id, String code, String hostName, long smallBlindAmount, long bigBlindAmount,
        int playerCount, int maxPlayers, boolean isYourGame, List<Guest> players) {

    public static TablePreview of(Game game, String viewer) {
        return new TablePreview(game.getId(), game.getCode(), game.getHostName(), game.getSmallBlindAmount(),
                game.getBigBlindAmount(), game.getPlayerCount(), game.getMaxPlayers(),
                viewer != null && game.hasPlayer(viewer),
                game.getPlayers().stream().map(p -> new Guest(p.getName(), p.getAvatar(), p.isBot())).toList());
    }

    public record Guest(String name, String avatar, boolean isBot) {
    }
}
