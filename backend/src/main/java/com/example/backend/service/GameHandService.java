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

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class GameHandService {
    private static final Logger logger = LoggerFactory.getLogger(GameHandService.class);

    private static final long TIME_BANK_BONUS_MS = 10_000;
    private static final int SEAT_KEPT_MINUTES = 15;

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

            if (game.isEnding()) {
                gameLifecycleService.closeTable(game);
                return;
            }
            if (game.isPaused()) {
                return; // the host starts the next hand
            }
            List<PlayerActionEvent> changes = settleSeats(game);
            if (game.hasNoPeople()) {
                gameLifecycleService.closeTable(game);
                return;
            }
            if (!changes.isEmpty()) {
                gameRepository.save(game);
                changes.forEach(change -> {
                    change.setGameState(new Game(game));
                    eventPublisher.publishEvent(change);
                });
            }

            List<Player> dealtIn = game.getPlayers().stream().filter(p -> !p.isSittingOut()).toList();
            if (dealtIn.size() < 2 || dealtIn.stream().allMatch(Player::isBot)) {
                logger.debug("Not enough active players in game {} to start a hand", gameId);
                return;
            }

            game.setHandsPlayed(game.getHandsPlayed() + 1);
            if (game.getHandsPlayed() % 10 == 0) {
                game.getPlayers().forEach(p -> p.setTimeBankMs(p.getTimeBankMs() + TIME_BANK_BONUS_MS));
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

    /**
     * Between hands: new blinds, buy-ins, and who sits out. People keep their seat when they are out of chips
     * and lose it only after fifteen minutes away. Returns what the table should hear about.
     */
    private List<PlayerActionEvent> settleSeats(Game game) {
        if (game.getNextBigBlind() > 0) {
            game.setSmallBlindAmount(game.getNextSmallBlind());
            game.setBigBlindAmount(game.getNextBigBlind());
            game.setNextSmallBlind(0);
            game.setNextBigBlind(0);
        }
        List<PlayerActionEvent> changes = new ArrayList<>();
        OffsetDateTime seatKeptSince = OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(SEAT_KEPT_MINUTES);
        for (Player p : List.copyOf(game.getPlayers())) {
            if (p.isSittingOut()) {
                if (p.getSittingOutSince() != null && p.getSittingOutSince().isBefore(seatKeptSince)) {
                    game.removePlayer(p.getId());
                    game.passHostIfGone();
                    changes.add(new PlayerActionEvent(game.getId(), p, PlayerActionEvent.ActionType.LEAVE, null, null));
                }
                continue;
            }
            if (!p.isSitOutNextHand() && p.getChips() < game.getBigBlindAmount() && (p.isBot() || p.isAutoRebuy())) {
                gameLifecycleService.autoRebuy(game, p);
                changes.add(new PlayerActionEvent(game.getId(), p, PlayerActionEvent.ActionType.REBUY, null, null));
            }
            if (p.isSitOutNextHand() || p.getChips() < game.getBigBlindAmount()) {
                p.sitOutNow();
                changes.add(new PlayerActionEvent(game.getId(), p, PlayerActionEvent.ActionType.SIT_OUT, null, null));
            }
        }
        return changes;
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
