package com.example.backend.scheduler;

import com.example.backend.entity.Game;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import com.example.backend.service.GameLocks;
import com.example.backend.service.GameService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

@Component
public class GameScheduler {
    private static final Logger logger = LoggerFactory.getLogger(GameScheduler.class);

    @Value("${game.scheduler.round-end-delay:5000}")
    private long roundEndDelay; // milliseconds to wait after round end before starting new hand

    @Value("${game.scheduler.player-timeout-delay:30000}")
    private long playerTimeoutDelay; // milliseconds to wait before auto-folding a player

    @Value("${game.scheduler.all-in-round-delay:2000}")
    private long allInRoundDelay; // milliseconds to wait between rounds when all players are all-in

    private final GameRepository gameRepository;
    private final GameService gameService;
    private final TaskScheduler taskScheduler;
    private final GameLocks locks;

    private final AtomicReference<Long> currentPlayerTimeoutInterval = new AtomicReference<>(5000L);
    private final AtomicReference<Long> currentGameStartInterval = new AtomicReference<>(8000L);

    // Track games with scheduled next hand starts
    private final Map<String, ScheduledFuture<?>> scheduledGameStarts = new ConcurrentHashMap<>();

    // Pending turn timeout per game (only one player acts at a time), keyed by gameId
    private final Map<String, ScheduledFuture<?>> scheduledPlayerTimeouts = new ConcurrentHashMap<>();

    // Bumped on every schedule/cancel; a timer only acts if its epoch is still the game's current one.
    // future.cancel() cannot stop a timer that has already started, this can.
    private final Map<String, Long> timeoutEpochs = new ConcurrentHashMap<>();

    // Performance metrics
    private final Map<String, AtomicLong> taskExecutionCounts = new ConcurrentHashMap<>();
    private final Map<String, AtomicLong> taskExecutionTimes = new ConcurrentHashMap<>();
    private final Map<String, AtomicLong> taskErrorCounts = new ConcurrentHashMap<>();
    private final Map<String, Instant> taskLastExecutions = new ConcurrentHashMap<>();

    public GameScheduler(GameRepository gameRepository, @Lazy GameService gameService, TaskScheduler taskScheduler,
            GameLocks locks) {
        this.gameRepository = gameRepository;
        this.gameService = gameService;
        this.taskScheduler = taskScheduler;
        this.locks = locks;
    }

    @PostConstruct
    public void initMetrics() {
        // Initialize metrics for each task
        for (String task : List.of("startWaitingGames", "scheduleNextHand", "schedulePlayerTimeout")) {
            taskExecutionCounts.put(task, new AtomicLong(0));
            taskExecutionTimes.put(task, new AtomicLong(0));
            taskErrorCounts.put(task, new AtomicLong(0));
            taskLastExecutions.put(task, Instant.now());
        }

        logger.info(
                "GameScheduler initialized with roundEndDelay={}, playerTimeoutDelay={}, currentGameStartInterval={}",
                roundEndDelay, playerTimeoutDelay, currentGameStartInterval.get());
    }

    /**
     * This method runs at a fixed rate to start waiting games
     * Using Spring's @Scheduled annotation for better reliability on cloud
     * platforms
     */
    @Scheduled(fixedRate = 8000)
    public void startWaitingGames() {
        logger.info("Checking for waiting games to start...");
        String taskName = "startWaitingGames";
        Instant start = Instant.now();
        taskLastExecutions.put(taskName, start);

        try {
            // Try the alternative method first
            List<Game> waitingGames = gameRepository.findWaitingGamesWithAutoStart();

            logger.info("Found {} waiting games with auto-start enabled", waitingGames.size());

            // Filter games that can auto-start (using the canAutoStart method)
            List<Game> readyToStartGames = waitingGames.stream()
                    .filter(game -> {
                        boolean canStart = game.canAutoStart();
                        int playerCount = game.getPlayers().size();
                        logger.info("Game {} has {} players, canAutoStart={}",
                                game.getId(), playerCount, canStart);
                        return canStart;
                    })
                    .toList();

            logger.info("After filtering, {} games are ready to auto-start", readyToStartGames.size());

            if (!readyToStartGames.isEmpty()) {
                readyToStartGames.forEach(game -> {
                    try {
                        // Skip games that already have a scheduled start
                        if (scheduledGameStarts.containsKey(game.getId())) {
                            logger.info("Skipping game {} as it already has a scheduled start", game.getId());
                            return;
                        }

                        gameService.startNewHand(game.getId());
                        logger.info("Auto-started game: {}", game.getId());
                    } catch (Exception e) {
                        logger.error("Failed to auto-start game {}: {}", game.getId(), e.getMessage(), e);
                    }
                });
            } else {
                logger.info("No games are ready to auto-start");
            }

            // Update metrics
            taskExecutionCounts.get(taskName).incrementAndGet();
            taskExecutionTimes.get(taskName).addAndGet(Duration.between(start, Instant.now()).toMillis());
        } catch (Exception e) {
            logger.error("Error in startWaitingGames scheduler: {}", e.getMessage(), e);
            taskErrorCounts.get(taskName).incrementAndGet();
        }
    }

    /** A night ends by itself after 30 minutes without a hand. A table stuck mid-hand goes after a day. */
    @Scheduled(fixedRate = 300_000)
    public void closeIdleTables() {
        try {
            for (Game listed : gameRepository.findAll()) {
                if (isIdle(listed)) {
                    locks.run(listed.getId(), () -> {
                        // looked up again under the lock: a hand may have started meanwhile
                        if (gameRepository.findById(listed.getId()).filter(GameScheduler::isIdle).isPresent()) {
                            gameService.deleteGame(listed.getId());
                        }
                    });
                }
            }
        } catch (Exception e) {
            logger.error("Error closing idle tables: {}", e.getMessage(), e);
        }
    }

    private static boolean isIdle(Game game) {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        return (game.getStatus() == Game.GameStatus.WAITING && game.getLastActivityTime() != null
                && game.getLastActivityTime().isBefore(now.minusMinutes(30)))
                || (game.getUpdatedAt() != null && game.getUpdatedAt().isBefore(now.minusHours(24)));
    }

    /**
     * Logs performance metrics
     * Using Spring's @Scheduled annotation for better reliability
     */
    @Scheduled(fixedRate = 60000)
    public void logMetrics() {
        StringBuilder sb = new StringBuilder("Scheduler Metrics:\n");

        // Format each task's metrics
        for (String task : taskExecutionCounts.keySet()) {
            long count = taskExecutionCounts.get(task).get();
            long totalTimeMs = taskExecutionTimes.get(task).get();
            long avgTimeMs = count > 0 ? totalTimeMs / count : 0;
            long errors = taskErrorCounts.get(task).get();
            Instant lastExecution = taskLastExecutions.get(task);

            sb.append(String.format("  %s: executions=%d, avgTime=%dms, errors=%d, lastRun=%s\n",
                    task, count, avgTimeMs, errors,
                    Duration.between(lastExecution, Instant.now()).toSeconds() + "s ago"));
        }

        // Add scheduler configuration
        sb.append(String.format(
                "Intervals: playerTimeout=%dms, gameStart=%dms, roundEndDelay=%dms, playerTimeoutDelay=%dms\n",
                currentPlayerTimeoutInterval.get(), currentGameStartInterval.get(), roundEndDelay, playerTimeoutDelay));

        // Add info about scheduled game starts and player timeouts
        sb.append(String.format("Scheduled game starts: %d, Scheduled player timeouts: %d\n",
                scheduledGameStarts.size(), scheduledPlayerTimeouts.size()));

        logger.info(sb.toString());
    }

    /**
     * Schedule the next hand for a game after the round end delay
     * 
     * @param gameId The ID of the game to schedule next hand for
     */
    public void scheduleNextHand(String gameId) {
        String taskName = "scheduleNextHand";
        Instant start = Instant.now();
        taskLastExecutions.put(taskName, start);

        try {
            logger.info("Scheduling next hand for game {} after {}ms delay", gameId, roundEndDelay);

            // Cancel any existing scheduled start for this game
            ScheduledFuture<?> existingTask = scheduledGameStarts.remove(gameId);
            if (existingTask != null && !existingTask.isDone()) {
                existingTask.cancel(false);
            }

            // Schedule the new hand start after delay
            ScheduledFuture<?> future = taskScheduler.schedule(() -> {
                try {
                    Game game = gameRepository.findById(gameId).orElse(null);
                    if (game != null && game.getStatus() == Game.GameStatus.WAITING) {
                        gameService.startNewHand(gameId);
                        logger.info("Started new hand for game {} after delay", gameId);
                    } else {
                        logger.debug("Skipping scheduled start for game {}: game not found or not in WAITING status",
                                gameId);
                    }
                } catch (Exception e) {
                    logger.error("Error starting new hand for game {}: {}", gameId, e.getMessage(), e);
                } finally {
                    // Remove from tracking map when done
                    scheduledGameStarts.remove(gameId);
                }
            }, Instant.now().plusMillis(roundEndDelay));

            // Store the future for potential cancellation
            scheduledGameStarts.put(gameId, future);

            // Update metrics
            taskExecutionCounts.get(taskName).incrementAndGet();
            taskExecutionTimes.get(taskName).addAndGet(Duration.between(start, Instant.now()).toMillis());
        } catch (org.springframework.core.task.TaskRejectedException e) {
            logger.debug("Next hand scheduling rejected for game {} (likely shutting down)", gameId);
        } catch (Exception e) {
            logger.error("Error scheduling next hand for game {}: {}", gameId, e.getMessage(), e);
            taskErrorCounts.get(taskName).incrementAndGet();
        }
    }

    /**
     * Schedule a player timeout action with delay
     * 
     * @param gameId   The ID of the game
     * @param playerId The ID of the player who timed out
     */
    public void schedulePlayerTimeout(String gameId, String playerId) {
        String taskName = "schedulePlayerTimeout";
        Instant start = Instant.now();
        taskLastExecutions.put(taskName, start);

        try {
            logger.info("Scheduling timeout for player {} in game {} after {}ms delay", playerId, gameId,
                    playerTimeoutDelay);

            // Replaces whatever timeout the game had, whichever player it was for
            long epoch = cancelGameTimeout(gameId);
            timeBankStartTimes.remove(gameId + ":" + playerId); // a new turn has not used its time bank yet

            // Schedule the player timeout after delay
            ScheduledFuture<?> future = taskScheduler.schedule(() -> {
                handlePlayerTimeOut(gameId, playerId, epoch);
            }, Instant.now().plusMillis(playerTimeoutDelay));

            // Store the future for potential cancellation
            scheduledPlayerTimeouts.put(gameId, future);

            // Update metrics
            taskExecutionCounts.get(taskName).incrementAndGet();
            taskExecutionTimes.get(taskName).addAndGet(Duration.between(start, Instant.now()).toMillis());
        } catch (org.springframework.core.task.TaskRejectedException e) {
            logger.debug("Player timeout scheduling rejected for game {} (likely shutting down)", gameId);
        } catch (Exception e) {
            logger.error("Error scheduling timeout for player {} in game {}: {}", playerId, gameId, e.getMessage(), e);
            taskErrorCounts.get(taskName).incrementAndGet();
        }
    }

    // Track when time bank usage starts for specific players
    private final Map<String, Instant> timeBankStartTimes = new ConcurrentHashMap<>();

    private void handlePlayerTimeOut(String gameId, String playerId, long epoch) {
        // Under the game lock, so an action that got there first has already cancelled this timer (bumped the epoch)
        locks.run(gameId, () -> handlePlayerTimeOutLocked(gameId, playerId, epoch));
    }

    private void handlePlayerTimeOutLocked(String gameId, String playerId, long epoch) {
        // Key for this player's time bank usage
        String timeoutKey = gameId + ":" + playerId;
        if (!isCurrentTimeout(gameId, epoch)) {
            logger.debug("Ignoring stale timeout for player {} in game {}", playerId, gameId);
            return;
        }
        try {
            Game game = gameRepository.findById(gameId).orElse(null);
            if (game != null && game.getStatus() != Game.GameStatus.WAITING) {
                // Double check that this player is still the current player
                if (game.isPlayersTurn(playerId)) {
                    Player player = game.getPlayerById(playerId);

                    if (player != null && player.getTimeBankMs() > 0 && !timeBankStartTimes.containsKey(timeoutKey)) {
                        // Activate Time Bank
                        logger.info("Player {} standard time expired, activating Time Bank ({} ms left)", playerId,
                                player.getTimeBankMs());
                        timeBankStartTimes.put(timeoutKey, Instant.now());
                        gameService.useTimeBank(gameId, playerId);

                        // Schedule final timeout for the rest of their time bank
                        ScheduledFuture<?> future = taskScheduler.schedule(() -> {
                            handlePlayerTimeOut(gameId, playerId, epoch);
                        }, Instant.now().plusMillis(player.getTimeBankMs()));

                        scheduledPlayerTimeouts.put(gameId, future);
                        return; // Return early, don't fold yet
                    }

                    // Out of time (and time bank): check if that is free, otherwise fold
                    int timeouts = player == null ? 0 : player.getTimeouts() + 1; // the action below resets it
                    long inThisRound = game.getCurrentBettingRound().getBets().getOrDefault(playerId, 0L);
                    if (inThisRound >= game.getCurrentBet()) {
                        gameService.check(gameId, playerId);
                    } else {
                        gameService.fold(gameId, playerId);
                    }
                    logger.info("Player {} in game {} ran out of time", playerId, gameId);
                    countTimeout(gameId, playerId, timeouts);
                } else {
                    logger.debug("Skipping timeout for player {} in game {}: no longer their turn", playerId, gameId);
                }
            } else {
                logger.debug("Skipping timeout for player {} in game {}: game not found or in WAITING status", playerId,
                        gameId);
            }
        } catch (Exception e) {
            logger.error("Error handling timeout for player {} in game {}: {}", playerId, gameId, e.getMessage(), e);
        } finally {
            // Remove from tracking map when done auto-folding (or if skip)
            if (isCurrentTimeout(gameId, epoch) && !timeBankStartTimes.containsKey(timeoutKey)) {
                scheduledPlayerTimeouts.remove(gameId);
            }
        }
    }

    /** Two turns in a row without a sign of life: they sit out from the next hand. */
    private void countTimeout(String gameId, String playerId, int timeouts) {
        Game game = gameRepository.findById(gameId).orElse(null);
        Player player = game == null ? null : game.getPlayerById(playerId);
        if (player == null) {
            return;
        }
        player.setTimeouts(timeouts);
        if (timeouts >= 2) {
            player.setSitOutNextHand(true);
        }
        gameRepository.save(game);
    }

    /** Cancels the game's pending timeout, and invalidates a copy that is already running. Returns the new epoch. */
    public long cancelGameTimeout(String gameId) {
        long epoch = timeoutEpochs.merge(gameId, 1L, Long::sum);
        ScheduledFuture<?> existing = scheduledPlayerTimeouts.remove(gameId);
        if (existing != null && !existing.isDone()) {
            existing.cancel(false);
            logger.debug("Cancelled scheduled timeout for game {}", gameId);
        }
        return epoch;
    }

    private boolean isCurrentTimeout(String gameId, long epoch) {
        Long current = timeoutEpochs.get(gameId);
        return current != null && current == epoch;
    }

    public long cancelPlayerTimeout(String gameId, String playerId) {
        // Create a unique key for this timeout
        String timeoutKey = gameId + ":" + playerId;
        long usedTimeBankMs = 0;

        cancelGameTimeout(gameId);

        // Calculate and return used time bank if applicable
        Instant tbStart = timeBankStartTimes.remove(timeoutKey);
        if (tbStart != null) {
            usedTimeBankMs = Duration.between(tbStart, Instant.now()).toMillis();
            logger.info("Player {} used {} ms of Time Bank", playerId, usedTimeBankMs);
        }
        return usedTimeBankMs;
    }

    /**
     * Schedule the next all-in action for a game
     * 
     * @param gameId The ID of the game
     */
    public void scheduleAllInAction(String gameId) {
        String taskName = "scheduleAllInAction";
        Instant start = Instant.now();
        taskLastExecutions.put(taskName, start);

        try {
            logger.info("Scheduling all-in action for game {} after {}ms delay", gameId, allInRoundDelay);

            taskScheduler.schedule(() -> {
                try {
                    gameService.executeAllInAction(gameId);
                } catch (Exception e) {
                    logger.error("Error executing scheduled all-in action for game {}: {}", gameId, e.getMessage(), e);
                }
            }, Instant.now().plusMillis(allInRoundDelay));

            // Update metrics
            taskExecutionCounts.computeIfAbsent(taskName, k -> new AtomicLong(0)).incrementAndGet();
            taskExecutionTimes.computeIfAbsent(taskName, k -> new AtomicLong(0))
                    .addAndGet(Duration.between(start, Instant.now()).toMillis());
        } catch (org.springframework.core.task.TaskRejectedException e) {
            logger.debug("All-in action scheduling rejected for game {} (likely shutting down)", gameId);
        } catch (Exception e) {
            logger.error("Error scheduling all-in action for game {}: {}", gameId, e.getMessage(), e);
            taskErrorCounts.computeIfAbsent(taskName, k -> new AtomicLong(0)).incrementAndGet();
        }
    }
}
