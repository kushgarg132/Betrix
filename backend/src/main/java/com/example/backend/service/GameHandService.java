package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.CardsDealtEvent;
import com.example.backend.exception.GameStateException;
import com.example.backend.event.GameStartedEvent;
import com.example.backend.event.PlayerActionEvent;
import com.example.backend.model.Card;
import com.example.backend.model.Player;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.repository.GameRepository;
import com.example.backend.scheduler.GameScheduler;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class GameHandService {
    private static final Logger logger = LoggerFactory.getLogger(GameHandService.class);

    private final GameRepository gameRepository;
    private final GameValidatorService gameValidatorService;
    private final BettingManager bettingManager;
    private final GameEventPublisher eventPublisher;
    private final GameLifecycleService gameLifecycleService;
    private final GameScheduler gameScheduler;

    public void startNewHand(String gameId) {
        logger.info("Starting a new hand for game '{}'", gameId);
        try {
            Game game = gameValidatorService.validateGameExists(gameId);

            if (game.getStatus() != Game.GameStatus.WAITING) {
                throw new GameStateException("Game already in progress");
            }

            // Players who cannot cover the big blind give up their seat. Removed from this very object:
            // going through leaveGame changed another copy, and saving this one brought them back.
            List<Player> broke = game.getPlayers().stream()
                    .filter(p -> p.getChips() < game.getBigBlindAmount()).toList();
            broke.forEach(p -> game.removePlayer(p.getId()));
            if (game.hasNoPeople()) {
                gameLifecycleService.closeTable(game);
                return;
            }
            if (!broke.isEmpty()) {
                gameRepository.save(game);
                broke.forEach(p -> eventPublisher.publishEvent(new PlayerActionEvent(
                        gameId, p, PlayerActionEvent.ActionType.LEAVE, null, new Game(game))));
            }

            long activePlayersCount = game.getPlayers().stream().filter(p -> !p.isSittingOut()).count();
            if (activePlayersCount < 2) {
                logger.debug("Not enough active players in game {} to start a hand", gameId);
                return;
            }

            game.resetForNewHand();
            game.setStatus(Game.GameStatus.STARTING);

            for (Player player : game.getPlayers()) {
                player.reset();
                if (!player.isSittingOut() && player.getChips() > 0) {
                    player.setActive(true);
                    player.addCard(game.getDeck().drawCard());
                    player.addCard(game.getDeck().drawCard());
                    game.getMainPot().addEligiblePlayer(player.getId());
                } else {
                    player.setActive(false);
                }
            }

            eventPublisher.publishEvent(new GameStartedEvent(gameId, new Game(game)));

            Map<String, List<Card>> playerCards = new HashMap<>();
            game.getPlayers().forEach(player -> {
                if (player.isActive() && player.getHand() != null && !player.getHand().isEmpty()) {
                    playerCards.put(player.getId(), new ArrayList<>(player.getHand()));
                }
            });
            eventPublisher.publishEvent(new CardsDealtEvent(gameId, playerCards));

            bettingManager.startNewBettingRound(game);
            gameRepository.save(game);
        } catch (Exception e) {
            logger.error("Error starting new hand: {}", e.getMessage());
            throw new RuntimeException("Failed to start new hand", e);
        }
    }

    public void executeAllInAction(String gameId) {
        try {
            Game game = gameValidatorService.validateGameExists(gameId);
            bettingManager.processAllInRound(game);
            gameRepository.save(game);
        } catch (Exception e) {
            logger.error("Error executing all-in action: {}", e.getMessage(), e);
            // A failed run-out used to leave the table stuck forever (nothing scheduled). Send the
            // hand back to WAITING and let the next hand start rather than lose the table.
            try {
                Game game = gameValidatorService.validateGameExists(gameId);
                game.setStatus(Game.GameStatus.WAITING);
                gameRepository.save(game);
                gameScheduler.scheduleNextHand(gameId);
            } catch (Exception recoveryFailure) {
                logger.error("Could not recover game {} after all-in failure: {}", gameId, recoveryFailure.getMessage());
            }
        }
    }
}
