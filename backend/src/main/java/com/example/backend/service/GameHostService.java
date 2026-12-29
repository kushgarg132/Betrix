package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.PlayerActionEvent;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.Player;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.repository.GameRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.function.Consumer;

/** What the host of a table can do. Every method checks that the caller is the host. */
@Service
@RequiredArgsConstructor
public class GameHostService {

    private final GameRepository gameRepository;
    private final GameValidatorService validator;
    private final GameService gameService;
    private final GameLifecycleService lifecycle;
    private final BotService botService;
    private final GameEventPublisher eventPublisher;
    private final GameLocks locks;

    /** Deals the first hand, or the next one after a pause. */
    public void start(String gameId, String caller) {
        locks.run(gameId, () -> {
            Game game = hostedGame(gameId, caller);
            long ready = game.getPlayers().stream().filter(p -> !p.isSittingOut()
                    && (p.isBot() || p.isAutoRebuy() || p.getChips() >= game.getBigBlindAmount())).count();
            if (ready < 2) {
                throw new GameStateException("You need at least two players to start");
            }
            change(gameId, caller, g -> g.setPaused(false));
            if (!game.handInProgress()) {
                gameService.startNewHand(gameId);
            }
        });
    }

    /** A hand in progress is played to the end. */
    public void setPaused(String gameId, String caller, boolean paused) {
        change(gameId, caller, game -> game.setPaused(paused));
    }

    /** From the next hand. */
    public void setBlinds(String gameId, String caller, long small, long big) {
        change(gameId, caller, game -> {
            lifecycle.validateBlinds(small, big);
            game.setNextSmallBlind(small);
            game.setNextBigBlind(big);
        });
    }

    public void setPublic(String gameId, String caller, boolean publicTable) {
        change(gameId, caller, game -> game.setPublicTable(publicTable));
    }

    /** The person cannot sit down here again tonight. */
    public void removePlayer(String gameId, String caller, String playerId) {
        locks.run(gameId, () -> {
            Game game = hostedGame(gameId, caller);
            Player target = validator.validatePlayerExists(game, playerId);
            if (target.isBot()) {
                botService.removeBot(gameId, playerId);
                return;
            }
            if (target.getUsername().equals(caller)) {
                throw new GameStateException("You cannot remove yourself");
            }
            game.getRemovedUsernames().add(target.getUsername());
            gameRepository.save(game);
            gameService.leaveGame(gameId, playerId);
        });
    }

    /** Closes the table, after the hand that is being played. */
    public void endNight(String gameId, String caller) {
        locks.run(gameId, () -> {
            Game game = hostedGame(gameId, caller);
            if (game.handInProgress()) {
                change(gameId, caller, g -> g.setEnding(true));
            } else {
                lifecycle.closeTable(game);
            }
        });
    }

    private Game hostedGame(String gameId, String caller) {
        Game game = validator.validateGameExists(gameId);
        validator.requireHost(game, caller);
        return game;
    }

    private void change(String gameId, String caller, Consumer<Game> edit) {
        locks.run(gameId, () -> {
            Game game = hostedGame(gameId, caller);
            edit.accept(game);
            gameRepository.save(game);
            eventPublisher.publishEvent(new PlayerActionEvent(gameId, game.getPlayerByUsername(caller),
                    PlayerActionEvent.ActionType.HOST, null, new Game(game)));
        });
    }
}
