package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.BotDifficulty;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import jakarta.annotation.PreDestroy;

import java.util.Collections;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class BotService {
    private static final Logger logger = LoggerFactory.getLogger(BotService.class);

    private final GameLifecycleService lifecycleService;
    private final GameRepository gameRepository;
    private final BotActionService botActionService;
    private final org.springframework.scheduling.TaskScheduler taskScheduler;
    private final GameLocks locks;

    private final ConcurrentHashMap<String, Set<String>> activeBots = new ConcurrentHashMap<>();

    // Latest announced turn per game. The same turn can be announced more than once; only the last one is played.
    private final ConcurrentHashMap<String, Long> latestTurn = new ConcurrentHashMap<>();

    // A bot turn can wait seconds on an external API. Keep that off the shared scheduler, whose
    // threads also fire player timeouts and hand starts.
    private final AtomicInteger botThreadCount = new AtomicInteger();
    private final ExecutorService botTurns = Executors.newFixedThreadPool(4, r -> {
        Thread t = new Thread(r, "bot-turn-" + botThreadCount.incrementAndGet());
        t.setDaemon(true);
        return t;
    });

    public BotService(GameLifecycleService lifecycleService, GameRepository gameRepository, 
                      BotActionService botActionService, org.springframework.scheduling.TaskScheduler taskScheduler,
                      GameLocks locks) {
        this.lifecycleService = lifecycleService;
        this.gameRepository = gameRepository;
        this.botActionService = botActionService;
        this.taskScheduler = taskScheduler;
        this.locks = locks;
    }

    public Player addBot(String gameId, BotDifficulty difficulty) {
        return locks.run(gameId, () -> addBotLocked(gameId, difficulty));
    }

    private Player addBotLocked(String gameId, BotDifficulty difficulty) {
        String diff = difficulty != null ? difficulty.name() : "MEDIUM";
        String botUsername = com.example.backend.security.PlayerIdentity.newBotUsername();

        // Join as bot (creates guest-style transient player)
        lifecycleService.joinGame(gameId, botUsername);

        // Re-fetch game to get the actual player with its persisted ID
        Game game = gameRepository.findById(gameId)
                .orElseThrow(() -> new GameNotFoundException("Game not found: " + gameId));

        Player actual = game.getPlayerByUsername(botUsername);
        if (actual == null) throw new RuntimeException("Bot player not found after join");

        actual.setBot(true);
        actual.setBotDifficulty(diff);
        gameRepository.save(game);

        activeBots.computeIfAbsent(gameId, k -> ConcurrentHashMap.newKeySet()).add(actual.getId());
        logger.info("Bot '{}' ({}) joined game {}", botUsername, diff, gameId);
        return actual;
    }

    /** After a restart the registry is empty; bots are the persisted players flagged isBot. */
    public void registerExistingBots(Game game) {
        game.getPlayers().stream().filter(Player::isBot).forEach(bot ->
                activeBots.computeIfAbsent(game.getId(), k -> ConcurrentHashMap.newKeySet()).add(bot.getId()));
    }

    public void removeBot(String gameId, String botPlayerId) {
        try {
            locks.run(gameId, () -> lifecycleService.leaveGame(gameId, botPlayerId));
        } catch (Exception e) {
            logger.warn("Could not remove bot {} from game {}: {}", botPlayerId, gameId, e.getMessage());
        }
        Set<String> bots = activeBots.get(gameId);
        if (bots != null) bots.remove(botPlayerId);
    }

    public void onGameUpdate(String gameId, Game game) {
        Set<String> bots = activeBots.getOrDefault(gameId, Collections.emptySet());
        if (bots.isEmpty()) return;

        for (String botId : bots) {
            int botIndex = findBotIndex(game, botId);
            if (botIndex < 0) continue;
            if (game.getCurrentPlayerIndex() == botIndex && isBotTurn(game, botIndex)) {
                long turn = latestTurn.merge(gameId, 1L, Long::sum);
                long delayMs = 1200 + (long) (Math.random() * 1800);
                try {
                    taskScheduler.schedule(() -> botTurns.execute(() -> {
                        if (latestTurn.get(gameId) != turn) {
                            return;
                        }
                        try {
                            botActionService.takeTurn(gameId, botId);
                        } catch (Exception e) {
                            logger.error("Error in bot turn for bot {} in game {}: {}", botId, gameId, e.getMessage());
                        }
                    }), java.time.Instant.now().plusMillis(delayMs));
                    logger.debug("Bot {} turn scheduled in {}ms in game {}", botId, delayMs, gameId);
                } catch (java.util.concurrent.RejectedExecutionException e) { // includes Spring TaskRejectedException
                    logger.debug("Bot turn scheduling rejected for game {} (likely shutting down)", gameId);
                }
            }
        }
    }

    @PreDestroy
    public void shutdown() {
        botTurns.shutdown();
    }

    public void cleanupGame(String gameId) {
        activeBots.remove(gameId);
    }

    private int findBotIndex(Game game, String botId) {
        var players = game.getPlayers();
        for (int i = 0; i < players.size(); i++) {
            if (botId.equals(players.get(i).getId())) return i;
        }
        return -1;
    }

    private boolean isBotTurn(Game game, int idx) {
        Player p = game.getPlayers().get(idx);
        return p.isActive() && !p.isHasFolded() && !p.isSittingOut();
    }
}
