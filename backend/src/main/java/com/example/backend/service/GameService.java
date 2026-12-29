package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.BlindPayload;
import com.example.backend.security.GuestProfile;

import java.util.List;

public interface GameService {
    List<Game> getAllGames();

    Game createGame(BlindPayload payload, String hostUsername, String hostName, boolean publicTable, String clubId);

    /** guest is the caller's chosen name and picture, null for registered players. */
    Game joinGame(String gameId, String username, GuestProfile guest);

    void rebuy(String gameId, String playerId);

    void useTimeBank(String gameId, String playerId);

    void startNewHand(String gameId);

    void placeBet(String gameId, String playerId, long amount);

    void check(String gameId, String playerId);

    void fold(String gameId, String playerId);

    void leaveGame(String gameId, String playerId);

    void sitOut(String gameId, String playerId);

    void sitIn(String gameId, String playerId);

    void executeAllInAction(String gameId);

    Game getGameForPlayer(String gameId, String playerId);

    Game getGameForPlayer(Game game, String playerId);

    boolean deleteGame(String gameId);
}