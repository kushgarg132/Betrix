package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class GameValidatorService {
    private static final Logger logger = LoggerFactory.getLogger(GameValidatorService.class);

    private final GameRepository gameRepository;
    private final UserRepository userRepository;

    public Game validateGameExists(String gameId) {
        if (gameId == null || gameId.trim().isEmpty()) {
            logger.error("Game ID cannot be null or empty");
            throw new IllegalArgumentException("Game ID cannot be null or empty");
        }
        return gameRepository.findById(gameId)
                .orElseThrow(() -> {
                    logger.error("Game not found with ID: {}", gameId);
                    return new GameNotFoundException("Game not found: " + gameId);
                });
    }

    public void validateGameNotFull(Game game) {
        if (game.isGameFull()) {
            logger.error("Game is full");
            throw new GameStateException("Game is full");
        }
    }

    public void validateGameStatus(Game game, Game.GameStatus expectedStatus) {
        if (game.getStatus() != expectedStatus) {
            logger.error("Invalid game status: expected {}, but was {}", expectedStatus, game.getStatus());
            throw new GameStateException("Invalid game status");
        }
    }

    public Player validatePlayerExists(Game game, String playerId) {
        if (playerId == null || playerId.isEmpty()) {
            logger.error("Player ID cannot be null or empty");
            throw new IllegalArgumentException("Player ID cannot be null or empty");
        }

        return game.getPlayers().stream()
                .filter(p -> p.getId().equals(playerId))
                .findFirst()
                .orElseThrow(() -> {
                    logger.error("Player not found in game: {}", playerId);
                    return new GameNotFoundException("Player not found in game: " + playerId);
                });
    }

    public void validateSeated(Game game, String username) {
        if (username == null || !game.hasPlayer(username)) {
            throw new AccessDeniedException("Not seated at this table");
        }
    }

    /** Watching needs a sign-in, guest or not. Someone the host removed is out for the night. */
    public void requireViewer(Game game, String username) {
        if (username == null || game.getRemovedUsernames().contains(username)) {
            throw new AccessDeniedException("You cannot watch this table");
        }
    }

    /** Only the host runs the table. */
    public void requireHost(Game game, String username) {
        if (username == null || !username.equals(game.getHostUsername())) {
            throw new AccessDeniedException("Only the host can do this");
        }
    }

    /** The caller's own seat at this table, looked up by username. There is no client-supplied
     * playerId to check any more -- the caller can only ever act as themselves. */
    public Player requireOwnPlayer(Game game, String username) {
        Player player = username != null ? game.getPlayerByUsername(username) : null;
        if (player == null) {
            throw new AccessDeniedException("Not seated at this table");
        }
        return player;
    }

    public void validatePlayerTurn(Game game, String playerId) {
        if (!game.isPlayersTurn(playerId)) {
            logger.error("Not player's turn");
            throw new GameStateException("Not player's turn");
        }
    }

    public void validatePlayerNotFolded(Player player) {
        if (player.isHasFolded()) {
            logger.error("Player has folded");
            throw new GameStateException("Player has folded");
        }
    }

    public void validateCanCheck(Game game, Player player) {
        long betPlaced = game.getCurrentBettingRound().getBets().getOrDefault(player.getId(), 0L);
        if (betPlaced < game.getCurrentBet()) {
            logger.error("Cannot check while facing a bet");
            throw new IllegalArgumentException("Cannot check, you must call or fold");
        }
    }

    public void validatePlayerBetAmount(Game game, Player player, long amount) {
        long betPlacedAmount = game.getCurrentBettingRound().getBets().getOrDefault(player.getId(), 0L);
        long betPlacedTotal = betPlacedAmount + amount;
        if (amount < 0) {
            logger.error("Bet amount cannot be negative");
            throw new IllegalArgumentException("Bet amount cannot be negative");
        }else if(amount > player.getChips()){
            logger.error("Bet amount cannot be greater than Balance");
            throw new IllegalArgumentException("Bet amount cannot be greater than Balance");
        } else if (betPlacedTotal < game.getCurrentBet() && player.getChips() > amount) {
            logger.error("Bet amount must be at least the current bet amount to call");
            throw new IllegalArgumentException("Insufficient bet amount");
        } else if (betPlacedTotal > game.getCurrentBet() && player.getChips() > amount) {
            long minRaise = game.getMinRaiseAmount() > 0 ? game.getMinRaiseAmount() : game.getBigBlindAmount();
            long raiseSize = betPlacedTotal - game.getCurrentBet();
            if (raiseSize < minRaise) {
                logger.error("Raise must add at least {}", minRaise);
                throw new IllegalArgumentException("Raise must be at least " + minRaise + " more than the current bet");
            }
        }
    }
}