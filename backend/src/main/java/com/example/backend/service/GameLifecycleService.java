package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.PlayerActionEvent;
import com.example.backend.event.PlayerJoinedEvent;
import com.example.backend.model.BlindPayload;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.LedgerEntry;
import com.example.backend.model.Player;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.resolver.SubscriptionResolver;
import com.example.backend.security.GuestProfile;
import com.example.backend.security.PlayerIdentity;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
@RequiredArgsConstructor
public class GameLifecycleService {
    private static final Logger logger = LoggerFactory.getLogger(GameLifecycleService.class);

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final GameValidatorService gameValidatorService;
    private final GameEventPublisher eventPublisher;
    private final GameActionService gameActionService;
    private final NightService nightService;

    // No 0/O, 1/I/L: people read codes to each other
    private static final String CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RNG = new SecureRandom();

    /** Play money: every player, guest or registered, sits down with the same stack. */
    @Value("${game.buy-in:10000}")
    private long buyIn;

    public List<Game> getAllGames() {
        List<Game> games = gameRepository.findAll();
        games.forEach(game -> {
            game.getPlayers().forEach(Player::hideDetails);
            game.setDeck(new com.example.backend.model.Deck());
        });
        return games;
    }

    /** Everyone buys in for the same amount at any stakes, so a buy-in must cover at least ten big blinds. */
    public void validateBlinds(long small, long big) {
        if (small < 1 || big < small || big > buyIn / 10) {
            throw new IllegalArgumentException("Blinds must satisfy 1 <= small blind <= big blind <= " + buyIn / 10);
        }
    }

    static String newCode(int length) {
        return RNG.ints(length, 0, CODE_ALPHABET.length()).mapToObj(i -> CODE_ALPHABET.substring(i, i + 1))
                .collect(java.util.stream.Collectors.joining());
    }

    /** The table waits, paused, until the host starts it: friends need time to arrive. */
    public Game createGame(BlindPayload payload, String hostUsername, String hostName, boolean publicTable,
            String clubId) {
        validateBlinds(payload.getSmallBlindAmount(), payload.getBigBlindAmount());
        Game game = new Game(payload.getSmallBlindAmount(), payload.getBigBlindAmount());
        game.setCode(newCode(6));
        game.setClubId(clubId);
        game.setHostUsername(hostUsername);
        game.setHostName(hostName);
        game.setPublicTable(publicTable);
        game.setPaused(true);
        gameRepository.save(game);
        logger.debug("Game created with ID: {}", game.getId());
        return game;
    }

    public Game getGameForPlayer(Game activeGame, String playerId) {
        boolean reveal = activeGame.showdownRevealsHands();

        activeGame.getPlayers().forEach(player -> {
            boolean isViewer = playerId != null && playerId.equals(player.getId());
            if (!isViewer) {
                player.hidePlans();
                if (!reveal || player.isHasFolded()) {
                    player.hideDetails();
                }
            }
        });
        activeGame.setDeck(null);
        return activeGame;
    }

    public Game getGameForPlayer(String gameId, String playerId) {
        Game game = gameValidatorService.validateGameExists(gameId);
        return getGameForPlayer(game, playerId);
    }

    public Game joinGame(String gameId, String username) {
        return joinGame(gameId, username, null);
    }

    public Game joinGame(String gameId, String username, GuestProfile guest) {
        try {
            boolean isGuest = PlayerIdentity.isTransient(username);
            com.example.backend.entity.User user = null;
            if (!isGuest) {
                user = userRepository.findByUsername(username).orElseThrow(() ->
                        new RuntimeException("User not found: " + username));
            }

            Game game = gameValidatorService.validateGameExists(gameId);

            if (game.getRemovedUsernames().contains(username)) {
                throw new GameStateException("The host removed you from this table");
            }

            // Already seated: a page reload, or coming back before the hand they left has ended
            Player seated = game.getPlayerByUsername(username);
            if (seated != null) {
                if (seated.isLeaving()) {
                    seated.setLeaving(false);
                    gameRepository.save(game);
                }
                return getGameForPlayer(game, seated.getId());
            }
            gameValidatorService.validateGameNotFull(game);

            // Back after leaving earlier tonight: the same chips, not a fresh buy-in
            LedgerEntry before = game.getLedger().get(username);
            Player player;
            if (before != null) {
                player = new Player(before.getName(), username, before.getChips());
                player.setAvatar(before.getAvatar());
            } else {
                String name;
                if (user != null) {
                    name = user.getName();
                } else if (PlayerIdentity.isBot(username)) {
                    name = PlayerIdentity.newBotName(n -> nameTaken(game, n));
                } else {
                    name = guest != null ? guest.name() : "Guest";
                }
                player = new Player(unusedName(game, name), username, buyIn);
                player.setAvatar(user != null ? user.getAvatarUrl() : guest != null ? guest.avatar() : null);
                player.setBot(PlayerIdentity.isBot(username));
            }

            if (game.getStatus() != Game.GameStatus.WAITING) {
                player.setActive(false);
            }

            game.seat(player, before != null ? before.getBuyIns() : buyIn);
            game.updateLastActivityTime();
            game.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
            gameRepository.save(game);

            eventPublisher.publishEvent(new PlayerJoinedEvent(gameId, player));
            return getGameForPlayer(game, player.getId());
        } catch (Exception e) {
            logger.error("Error joining game: {}", e.getMessage());
            throw new RuntimeException("Failed to join game", e);
        }
    }

    private static boolean nameTaken(Game game, String name) {
        return game.getLedger().values().stream().anyMatch(e -> name.equalsIgnoreCase(e.getName()));
    }

    /** "Kush", then "Kush 2": everyone who played tonight can be told apart. */
    private static String unusedName(Game game, String name) {
        String candidate = name;
        for (int n = 2; nameTaken(game, candidate); n++) {
            candidate = name + " " + n;
        }
        return candidate;
    }

    public void leaveGame(String gameId, String playerId) {
        logger.info("Player '{}' is leaving game '{}'", playerId, gameId);
        try {
            Game game = gameValidatorService.validateGameExists(gameId);
            Player player = gameValidatorService.validatePlayerExists(game, playerId);

            if (game.handInProgress()) {
                // What this player has put in this round is still part of the pot calculation, so they
                // stay seated (folded) until the hand ends; BettingManager removes leaving players then.
                player.setLeaving(true);
                game.passHostIfGone();
                gameRepository.save(game);
                if (!player.isHasFolded() && player.isActive()) {
                    if (game.isPlayersTurn(playerId)) {
                        gameActionService.fold(gameId, playerId);
                    } else {
                        gameActionService.foldOutOfTurn(gameId, playerId);
                    }
                }
                // Re-load: the fold may have ended the hand, which removes leaving players
                game = gameValidatorService.validateGameExists(gameId);
            } else {
                game.removePlayer(playerId);
                game.passHostIfGone();
            }

            eventPublisher.publishEvent(new PlayerActionEvent(
                    gameId, player, PlayerActionEvent.ActionType.LEAVE, null, new Game(game)));

            game.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));

            if (game.hasNoPeople()) {
                closeTable(game);
                return;
            }

            if (!game.handInProgress()) {
                gameRepository.save(game);
            }
        } catch (Exception e) {
            logger.error("Error leaving game: {}", e.getMessage());
            throw new RuntimeException("Failed to leave game", e);
        }
    }

    /**
     * The only way a table ends. The results are saved first: if that fails, the table is still there to try again.
     * Pending timers for the table find no game and do nothing.
     */
    public void closeTable(Game game) {
        boolean recap = nightService.record(game);
        gameRepository.delete(game);
        SubscriptionResolver.publishGameUpdate(game.getId(), GameUpdate.builder().gameId(game.getId())
                .type(GameUpdate.GameUpdateType.TABLE_CLOSED).payload(java.util.Map.of("recap", recap)).timestamp(OffsetDateTime.now(ZoneOffset.UTC)).build());
        SubscriptionResolver.cleanupGameSinks(game.getId());
        logger.info("Game '{}' closed", game.getId());
    }

    /** Out of chips: another buy-in. Refused while you still have a big blind, so a second tap costs nothing. */
    public void rebuy(String gameId, String playerId) {
        Game game = gameValidatorService.validateGameExists(gameId);
        Player player = gameValidatorService.validatePlayerExists(game, playerId);
        if (player.getChips() >= game.getBigBlindAmount()) {
            throw new GameStateException("You still have chips");
        }
        if (game.handInProgress() && player.isActive()) {
            throw new GameStateException("Wait for this hand to finish");
        }
        game.buyIn(player, buyIn);
        player.sitBackIn();
        announce(game, player, PlayerActionEvent.ActionType.REBUY);
    }

    /** For a player who asked for it, and for bots, before a new hand. */
    void autoRebuy(Game game, Player player) {
        game.buyIn(player, buyIn);
    }

    /** The turn clock ran out: the rest of the player's time bank starts, and everyone sees it. */
    public void useTimeBank(String gameId, String playerId) {
        Game game = gameValidatorService.validateGameExists(gameId);
        Player player = gameValidatorService.validatePlayerExists(game, playerId);
        gameValidatorService.validatePlayerTurn(game, playerId);
        game.setCurrentPlayerActionDeadline(
                OffsetDateTime.now(ZoneOffset.UTC).plus(Duration.ofMillis(player.getTimeBankMs())));
        game.setUsingTimeBank(true);
        announce(game, player, PlayerActionEvent.ActionType.TIME_BANK);
    }

    private void announce(Game game, Player player, PlayerActionEvent.ActionType type) {
        game.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        gameRepository.save(game);
        eventPublisher.publishEvent(new PlayerActionEvent(game.getId(), player, type, null, new Game(game)));
    }

    public void sitOut(String gameId, String playerId) {
        try {
            Game game = gameValidatorService.validateGameExists(gameId);
            Player player = gameValidatorService.validatePlayerExists(game, playerId);
            if (game.handInProgress() && player.isActive()) {
                player.setSitOutNextHand(true); // finish this hand first
            } else {
                player.sitOutNow();
            }
            announce(game, player, PlayerActionEvent.ActionType.SIT_OUT);
        } catch (Exception e) {
            logger.error("Error sitting out: {}", e.getMessage());
            throw new RuntimeException("Failed to sit out", e);
        }
    }

    public void sitIn(String gameId, String playerId) {
        try {
            Game game = gameValidatorService.validateGameExists(gameId);
            Player player = gameValidatorService.validatePlayerExists(game, playerId);
            if (player.isSittingOut() && player.getChips() < game.getBigBlindAmount()) {
                throw new GameStateException("You are out of chips. Rebuy to keep playing.");
            }
            player.sitBackIn();
            announce(game, player, PlayerActionEvent.ActionType.SIT_IN);
        } catch (Exception e) {
            logger.error("Error sitting in: {}", e.getMessage());
            throw new RuntimeException("Failed to sit in", e);
        }
    }

    public boolean deleteGame(String gameId) {
        try {
            Game game = gameValidatorService.validateGameExists(gameId);
            closeTable(game);
            return true;
        } catch (Exception e) {
            logger.error("Error deleting game: {}", e.getMessage());
            throw new RuntimeException("Failed to delete game", e);
        }
    }
}
