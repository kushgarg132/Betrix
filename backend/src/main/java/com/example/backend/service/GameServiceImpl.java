package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.BlindPayload;
import com.example.backend.security.GuestProfile;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class GameServiceImpl implements GameService {

    private final GameLifecycleService lifecycleService;
    private final GameHandService handService;
    private final GameActionService actionService;
    private final GameLocks locks;

    @Override
    public List<Game> getAllGames() {
        return lifecycleService.getAllGames();
    }

    @Override
    public Game createGame(BlindPayload payload, String hostUsername, String hostName, boolean publicTable,
            String clubId) {
        return lifecycleService.createGame(payload, hostUsername, hostName, publicTable, clubId);
    }

    @Override
    public Game joinGame(String gameId, String username, GuestProfile guest) {
        return locks.run(gameId, () -> lifecycleService.joinGame(gameId, username, guest));
    }

    @Override
    public void rebuy(String gameId, String playerId) {
        locks.run(gameId, () -> lifecycleService.rebuy(gameId, playerId));
    }

    @Override
    public void useTimeBank(String gameId, String playerId) {
        locks.run(gameId, () -> lifecycleService.useTimeBank(gameId, playerId));
    }

    @Override
    public Game getGameForPlayer(String gameId, String playerId) {
        // under the lock: a change is announced before it is saved, and a reader must not fall in between
        return locks.run(gameId, () -> lifecycleService.getGameForPlayer(gameId, playerId));
    }

    @Override
    public Game getGameForPlayer(Game game, String playerId) {
        return lifecycleService.getGameForPlayer(game, playerId);
    }

    @Override
    public void leaveGame(String gameId, String playerId) {
        locks.run(gameId, () -> lifecycleService.leaveGame(gameId, playerId));
    }

    @Override
    public void sitOut(String gameId, String playerId) {
        locks.run(gameId, () -> lifecycleService.sitOut(gameId, playerId));
    }

    @Override
    public void sitIn(String gameId, String playerId) {
        locks.run(gameId, () -> lifecycleService.sitIn(gameId, playerId));
    }

    @Override
    public boolean deleteGame(String gameId) {
        return locks.run(gameId, () -> lifecycleService.deleteGame(gameId));
    }

    @Override
    public void startNewHand(String gameId) {
        locks.run(gameId, () -> handService.startNewHand(gameId));
    }

    @Override
    public void executeAllInAction(String gameId) {
        locks.run(gameId, () -> handService.executeAllInAction(gameId));
    }

    @Override
    public void placeBet(String gameId, String playerId, long amount) {
        locks.run(gameId, () -> actionService.placeBet(gameId, playerId, amount));
    }

    @Override
    public void check(String gameId, String playerId) {
        locks.run(gameId, () -> actionService.check(gameId, playerId));
    }

    @Override
    public void fold(String gameId, String playerId) {
        locks.run(gameId, () -> actionService.fold(gameId, playerId));
    }
}
