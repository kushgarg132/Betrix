package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.Hand;
import com.example.backend.event.GameEndedEvent;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.HandPlayer;
import com.example.backend.model.Player;
import com.example.backend.repository.HandRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

/** Keeps every finished hand, and lets a winner nobody called show their cards. */
@Service
@RequiredArgsConstructor
public class HandHistoryService {
    private static final Logger logger = LoggerFactory.getLogger(HandHistoryService.class);
    private static final int PAGE = 20;

    private final HandRepository hands;
    private final GameValidatorService validator;
    private final NightService nightService;
    private final GameNotificationService notifications;
    private final GameLocks locks;

    /** Runs before the pot is cleared, inside the hand that is ending: it must never throw. */
    @EventListener
    public void record(GameEndedEvent event) {
        try {
            Game game = event.getGame();
            boolean showdown = game.showdownRevealsHands();
            Hand hand = new Hand();
            hand.setId(Hand.id(game.getId(), game.getHandsPlayed()));
            hand.setGameId(game.getId());
            hand.setNumber(game.getHandsPlayed());
            hand.setEndedAt(OffsetDateTime.now(ZoneOffset.UTC));
            hand.setBoard(List.copyOf(game.getCommunityCards()));
            hand.setPot(game.getPot());
            hand.setActions(List.copyOf(game.getHandLog()));
            hand.setPlayers(game.getPlayers().stream().filter(p -> !p.getHand().isEmpty())
                    .map(p -> part(p, showdown && !p.isHasFolded())).toList());
            hands.save(hand);
        } catch (RuntimeException e) {
            logger.error("Could not keep a hand of game {}: {}", event.getGameId(), e.getMessage(), e);
        }
    }

    private static HandPlayer part(Player player, boolean shown) {
        HandPlayer part = new HandPlayer();
        part.setUsername(player.getUsername());
        part.setName(player.getName());
        part.setAvatar(player.getAvatar());
        part.setCards(List.copyOf(player.getHand()));
        part.setShown(shown);
        part.setFolded(player.isHasFolded());
        part.setWon(player.getLastWinAmount());
        part.setRank(shown && player.getBestHand() != null ? player.getBestHand().getRank() : null);
        return part;
    }

    /** Newest first. During the night for the table and its watchers, afterwards for whoever can open the recap. */
    public List<Hand> page(String gameId, String username, Integer before) {
        try {
            validator.requireViewer(validator.validateGameExists(gameId), username);
        } catch (GameNotFoundException e) {
            nightService.visible(gameId, username);
        }
        return hands.findByGameIdAndNumberLessThanOrderByNumberDesc(gameId,
                before != null ? before : Integer.MAX_VALUE, Limit.of(PAGE));
    }

    /** For the winner of a hand everyone else folded, until the next one is dealt. */
    public void showCards(String gameId, String username) {
        locks.run(gameId, () -> {
            Game game = validator.validateGameExists(gameId);
            Player player = validator.requireOwnPlayer(game, username);
            Hand hand = game.handInProgress() ? null
                    : hands.findById(Hand.id(gameId, game.getHandsPlayed())).orElse(null);
            HandPlayer part = hand == null ? null : hand.player(username)
                    .filter(p -> p.getWon() > 0 && !p.isFolded() && !p.isShown()).orElse(null);
            if (part == null) {
                throw new GameStateException("There is nothing to show now");
            }
            part.setShown(true);
            hands.save(hand);
            notifications.notifyGameUpdate(GameUpdate.builder().gameId(gameId)
                    .type(GameUpdate.GameUpdateType.CARDS_SHOWN)
                    .payload(Map.of("playerId", player.getId(), "cards", part.getCards())).build());
        });
    }

    /** A guest became an account: they keep seeing their own cards. */
    public void renamePlayer(String from, String to) {
        List<Hand> played = hands.findByPlayersUsername(from);
        played.forEach(hand -> hand.player(from).ifPresent(p -> p.setUsername(to)));
        hands.saveAll(played);
    }
}
