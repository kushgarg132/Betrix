package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.PlayerActionEvent;
import com.example.backend.event.RoundStartedEvent;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.AutoAction;
import com.example.backend.model.AutoOptions;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;

/** Plays the move a player chose before their turn, on the server, so a locked phone does not matter. */
@Service
@RequiredArgsConstructor
public class AutoPlayService {
    private static final Logger logger = LoggerFactory.getLogger(AutoPlayService.class);
    private static final long DELAY_MS = 500; // long enough to see whose turn it is

    private final GameRepository gameRepository;
    private final GameValidatorService validator;
    private final GameService gameService;
    private final GameNotificationService notifications;
    private final TaskScheduler taskScheduler;
    private final GameLocks locks;

    public void set(String gameId, String username, AutoOptions options) {
        locks.run(gameId, () -> {
            Game game = validator.validateGameExists(gameId);
            Player player = validator.requireOwnPlayer(game, username);
            if (options.action() == AutoAction.NONE) {
                player.clearAutoAction();
            } else if (options.action() != null) {
                if (!game.handInProgress() || !player.isActive() || player.isAllIn()
                        || game.isPlayersTurn(player.getId())) {
                    throw new GameStateException("Choose this while you wait for your turn");
                }
                player.setAutoAction(options.action());
                player.setAutoCallAmount(options.action() == AutoAction.CALL ? options.callAmount() : 0);
            }
            if (options.autoRebuy() != null) {
                player.setAutoRebuy(options.autoRebuy());
            }
            gameRepository.save(game);
        });
    }

    @EventListener
    public void onRoundStarted(RoundStartedEvent event) {
        schedule(event.getGameId(), event.getGame());
    }

    @EventListener
    public void onPlayerAction(PlayerActionEvent event) {
        schedule(event.getGameId(), event.getGameState());
    }

    private void schedule(String gameId, Game game) {
        if (game == null || game.getCurrentPlayerIndex() < 0 || game.getCurrentPlayerIndex() >= game.getPlayers().size()) {
            return;
        }
        Player player = game.getPlayers().get(game.getCurrentPlayerIndex());
        if (player.getAutoAction() == AutoAction.NONE) {
            return;
        }
        try {
            taskScheduler.schedule(() -> {
                try {
                    play(gameId, player.getId());
                } catch (Exception e) {
                    logger.warn("Auto option of {} in game {} was not played: {}", player.getId(), gameId, e.getMessage());
                }
            }, Instant.now().plusMillis(DELAY_MS));
        } catch (TaskRejectedException e) {
            logger.debug("Auto option not scheduled in game {} (likely shutting down)", gameId);
        }
    }

    /** The option is used up either way; when it no longer fits the bet, the player decides. */
    void play(String gameId, String playerId) {
        locks.run(gameId, () -> {
            Game game = gameRepository.findById(gameId).orElse(null);
            Player player = game == null ? null : game.getPlayerById(playerId);
            if (player == null || !game.handInProgress() || !game.isPlayersTurn(playerId)
                    || player.getAutoAction() == AutoAction.NONE) {
                return;
            }
            AutoAction action = player.getAutoAction();
            long expected = player.getAutoCallAmount();
            long toCall = game.getCurrentBet() - game.getCurrentBettingRound().getBets().getOrDefault(playerId, 0L);
            player.clearAutoAction();
            gameRepository.save(game);
            notifications.notifyPlayerUpdate(GameUpdate.builder().gameId(gameId)
                    .type(GameUpdate.GameUpdateType.AUTO_OPTIONS)
                    .payload(Map.of("autoAction", AutoAction.NONE)).build(), playerId);

            if (toCall <= 0) {
                if (action != AutoAction.CALL) {
                    gameService.check(gameId, playerId);
                }
            } else if (action == AutoAction.CHECK_FOLD) {
                gameService.fold(gameId, playerId);
            } else if (action == AutoAction.CALL_ANY || (action == AutoAction.CALL && toCall == expected)) {
                gameService.placeBet(gameId, playerId, Math.min(player.getChips(), toCall));
            }
        });
    }
}
