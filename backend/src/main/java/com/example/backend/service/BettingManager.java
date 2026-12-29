package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.CardsDealtEvent;
import com.example.backend.event.GameEndedEvent;
import com.example.backend.model.*;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.event.RoundStartedEvent;
import com.example.backend.scheduler.GameScheduler;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

import static java.lang.Math.max;

@Service
@RequiredArgsConstructor
public class BettingManager {
    private static final Logger logger = LoggerFactory.getLogger(BettingManager.class);

    private final GameEventPublisher eventPublisher;
    private final HandEvaluator handEvaluator;
    private final GameScheduler gameScheduler;
    private final List<Game.PlayerAction> notAllowedStatus = List.of(Game.PlayerAction.NONE,
            Game.PlayerAction.SMALL_BLIND, Game.PlayerAction.BIG_BLIND);

    public void startNewBettingRound(Game game) {
        logger.info("Starting a new betting round for game with ID: {}", game.getId());
        game.setupNextRound();

        BettingRound.RoundType roundType = BettingRound.RoundType.PRE_FLOP;

        switch (game.getStatus()) {
            case STARTING:
                setupPreFlopBetting(game);
                roundType = BettingRound.RoundType.PRE_FLOP;
                break;
            case PRE_FLOP_BETTING:
                setupFlopBetting(game);
                roundType = BettingRound.RoundType.FLOP;
                break;
            case FLOP_BETTING:
                setupTurnBetting(game);
                roundType = BettingRound.RoundType.TURN;
                break;
            case TURN_BETTING:
                setupRiverBetting(game);
                roundType = BettingRound.RoundType.RIVER;
                break;
        }
        
        game.getCurrentBettingRound().setRoundType(roundType);

        if (game.getStatus() != Game.GameStatus.PRE_FLOP_BETTING && areAllActivePlayersAllIn(game)) {
            endTurns(game); // the board is running out: nobody has a decision left
        } else {
            String currentPlayerId = game.getPlayers().get(game.getCurrentPlayerIndex()).getId();
            gameScheduler.schedulePlayerTimeout(game.getId(), currentPlayerId);
        }

        // Publish event for round started
        eventPublisher.publishEvent(new RoundStartedEvent(game.getId(), game, roundType));

        logger.debug("Betting round started. Updated game state: {}", game);
    }

    private void setupPreFlopBetting(Game game) {
        // Post small blind. Posting moves the turn on: small blind -> big blind -> first to act. (setupNextRound
        // just pointed the turn at the seat after the button, which is the big blind when heads-up.)
        Player smallBlind = findPlayerByUsername(game, game.getSmallBlindUserId());
        game.setCurrentPlayerIndex(game.getPlayers().indexOf(smallBlind));
        placeBet(game, smallBlind, game.getSmallBlindAmount(), Game.PlayerAction.SMALL_BLIND);

        // Post big blind
        Player bigBlind = findPlayerByUsername(game, game.getBigBlindUserId());
        placeBet(game, bigBlind, game.getBigBlindAmount(), Game.PlayerAction.BIG_BLIND);

        game.setCurrentBet(game.getBigBlindAmount());
        game.setStatus(Game.GameStatus.PRE_FLOP_BETTING);
    }

    private void setupFlopBetting(Game game) {
        game.setStatus(Game.GameStatus.FLOP_BETTING);

        List<Card> communityCards = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            communityCards.add(game.getDeck().drawCard());
        }
        game.setCommunityCards(communityCards);

        // Publish flop cards dealt event
        eventPublisher.publishEvent(new CardsDealtEvent(
                game.getId(),
                CardsDealtEvent.DealType.FLOP,
                new ArrayList<>(communityCards)));
    }

    private void setupTurnBetting(Game game) {
        game.setStatus(Game.GameStatus.TURN_BETTING);

        // Add one card to the community cards
        List<Card> communityCards = game.getCommunityCards();
        Card turnCard = game.getDeck().drawCard();
        communityCards.add(turnCard);
        game.setCommunityCards(communityCards);

        // Publish turn card dealt event
        eventPublisher.publishEvent(new CardsDealtEvent(
                game.getId(),
                CardsDealtEvent.DealType.TURN,
                new ArrayList<>(communityCards)));
    }

    private void setupRiverBetting(Game game) {
        game.setStatus(Game.GameStatus.RIVER_BETTING);

        // Add one card to the community cards
        List<Card> communityCards = game.getCommunityCards();
        Card riverCard = game.getDeck().drawCard();
        communityCards.add(riverCard);
        game.setCommunityCards(communityCards);

        // Publish river card dealt event
        eventPublisher.publishEvent(new CardsDealtEvent(
                game.getId(),
                CardsDealtEvent.DealType.RIVER,
                new ArrayList<>(communityCards)));
    }

    /**
     * Initiates the sequence of revealing community cards when players are all-in.
     * Instead of a while loop, we schedule the next step to allow for UI delay.
     */
    private void initiateAllInSequence(Game game) {
        logger.info("All active players are all-in. Initiating all-in sequence for game: {}", game.getId());

        // Cancel any existing player timeouts as they don't apply when all-in
        String playerId = game.getPlayers().get(game.getCurrentPlayerIndex()).getId();
        gameScheduler.cancelPlayerTimeout(game.getId(), playerId);
        endTurns(game);

        // Schedule the next step immediately (or with small delay)
        gameScheduler.scheduleAllInAction(game.getId());
    }

    private static void endTurns(Game game) {
        game.setCurrentPlayerIndex(-1);
        game.setCurrentPlayerActionDeadline(null);
    }

    /**
     * Processes a single step of the all-in sequence.
     * Called by the GameService (triggered by Scheduler).
     */
    public void processAllInRound(Game game) {
        logger.info("Processing all-in round for game: {}. Current Status: {}", game.getId(), game.getStatus());

        if (game.getStatus() == Game.GameStatus.RIVER_BETTING) {
            // We reached the end, evaluate hands
            evaluateHandAndAwardPot(game);
        } else if (game.getStatus() != Game.GameStatus.PRE_FLOP_BETTING
                && game.getStatus() != Game.GameStatus.FLOP_BETTING
                && game.getStatus() != Game.GameStatus.TURN_BETTING) {
            // The hand already ended (fold, leave, recovery). Rescheduling here looped every 2 s for six
            // days on 2026-11-21 and filled the shared Atlas cluster.
            logger.warn("Dropping all-in step for game {}: hand is not in a betting round ({})",
                    game.getId(), game.getStatus());
        } else {
            // Advance to next round (FLOP -> TURN -> RIVER)
            startNewBettingRound(game);

            // Schedule the NEXT step
            gameScheduler.scheduleAllInAction(game.getId());
        }
    }

    public void placeBet(Game game, Player player, long amount, Game.PlayerAction action) {
        logger.info("Player '{}' is placing a bet of {} in game with ID: {}", player.getUsername(), amount,
                game.getId());
        long betPlacedAmount = game.getCurrentBettingRound().getBets().getOrDefault(player.getId(), 0L);
        long betPlacedTotal = betPlacedAmount + amount;
        boolean isAllIn = false;

        // Check for Blinds or All-in
        if (action == Game.PlayerAction.BIG_BLIND || action == Game.PlayerAction.SMALL_BLIND) {
            game.getLastActions().put(player.getUsername(), action);
        } else if (amount == player.getChips()) {
            game.getLastActions().put(player.getUsername(), Game.PlayerAction.ALL_IN);
            isAllIn = true;
        } else if (betPlacedTotal == game.getCurrentBet()) {
            if (amount == 0)
                game.getLastActions().put(player.getUsername(), Game.PlayerAction.CHECK);
            else
                game.getLastActions().put(player.getUsername(), Game.PlayerAction.CALL);
        } else if (betPlacedTotal > game.getCurrentBet()) {
            game.getLastActions().put(player.getUsername(), Game.PlayerAction.RAISE);
        }

        logAction(game, player, amount == 0 ? 0 : betPlacedTotal);

        if (betPlacedTotal > game.getCurrentBet()) {
            long raiseSize = betPlacedTotal - game.getCurrentBet();
            long minRaise = game.getMinRaiseAmount() > 0 ? game.getMinRaiseAmount() : game.getBigBlindAmount();
            if (raiseSize >= minRaise) {
                // a short all-in raise below the minimum does not reopen the betting at a new size
                game.setMinRaiseAmount(raiseSize);
            }
        }
        game.setCurrentBet(max(betPlacedTotal, game.getCurrentBet()));

        player.placeBet(amount);

        // Handle pot management
        if (isAllIn) {
            handleAllInBet(game, player, amount);
        } else {
            // Regular bet goes to main pot
            game.addToPot(amount);
        }

        game.getCurrentBettingRound().getBets().put(player.getId(), betPlacedTotal);

        // Move to next player after bet
        game.moveToNextPlayer();

        logger.debug("Bet placed. Updated game state: {}", game);
    }

    /** For the hand history. The board tells the street: the round's own type is set only after the blinds are in. */
    private static void logAction(Game game, Player player, long amount) {
        BettingRound.RoundType street = switch (game.getCommunityCards().size()) {
            case 0 -> BettingRound.RoundType.PRE_FLOP;
            case 3 -> BettingRound.RoundType.FLOP;
            case 4 -> BettingRound.RoundType.TURN;
            default -> BettingRound.RoundType.RIVER;
        };
        game.getHandLog().add(new HandAction(player.getName(), street,
                game.getLastActions().get(player.getUsername()), amount));
    }

    /**
     * Fold a player whose turn it is not (they are leaving the table). Unlike fold(), the turn stays
     * with whoever is to act.
     */
    public void foldWithoutTurn(Game game, Player player) {
        logger.info("Player '{}' is folding out of turn in game with ID: {}", player.getUsername(), game.getId());
        player.setHasFolded(true);
        player.setActive(false);
        game.getLastActions().put(player.getUsername(), Game.PlayerAction.FOLD);
        logAction(game, player, 0);
    }

    public void fold(Game game, Player player) {
        logger.info("Player '{}' is folding in game with ID: {}", player.getUsername(), game.getId());

        // Mark player as folded and record action
        player.setHasFolded(true);
        player.setActive(false);
        game.getLastActions().put(player.getUsername(), Game.PlayerAction.FOLD);
        logAction(game, player, 0);

        // Move to next player after fold
        game.moveToNextPlayer();

        logger.debug("Player '{}' folded. Updated game state: {}", player.getUsername(), game);
    }

    /**
     * Handles the creation of side pots when a player goes all-in
     */
    /**
     * Handles the creation of side pots when a player goes all-in
     * Simplified: Now explicitly delegates to updatePotAmounts at end of round.
     * This method simply adds to main pot temporarily.
     */
    private void handleAllInBet(Game game, Player allInPlayer, long amount) {
        logger.info("Player '{}' is all-in with {} chips", allInPlayer.getUsername(), amount);
        // Just add to main pot for now; will be redistributed correctly in
        // updatePotAmounts
        game.addToPot(amount);
    }

    public void handleCurrentBettingRound(Game game, String playerId) {
        // Run-out in progress (someone left during it): this round's bets are already in the pots and the
        // next card is already scheduled, so the only thing that can change is the hand ending early.
        if (game.getCurrentPlayerIndex() < 0 && getActivePlayerCount(game) > 1) {
            return;
        }
        // Check if betting round is complete
        if (isBettingRoundComplete(game)) {
            gameScheduler.cancelPlayerTimeout(game.getId(), playerId);

            // Update pot amounts before moving to the next round
            updatePotAmounts(game);

            if (getActivePlayerCount(game) <= 1 || game.getStatus() == Game.GameStatus.RIVER_BETTING) {
                // Game will be ended by the service that calls this method
                evaluateHandAndAwardPot(game);
                // Instead of immediately setting status to WAITING, the game will be scheduled
                // for restart
                // after a delay in evaluateHandAndAwardPot
            } else if (areAllActivePlayersAllIn(game)) {
                // If all active players are all-in, initiate the scheduled sequence
                initiateAllInSequence(game);
            } else {
                startNewBettingRound(game);
            }
        }
    }

    public boolean isBettingRoundComplete(Game game) {
        logger.info("Checking if betting round is complete for game with ID: {}", game.getId());
        int activePlayerCount = getActivePlayerCount(game);
        if (activePlayerCount <= 1) {
            logger.debug("Betting round complete status: true");
            return true;
        }

        // Only players with chips left have anything to decide: an all-in player is done for the hand, and
        // a lone player with chips only has to match the bet (there is nobody left to bet against)
        List<Player> deciding = game.getPlayers().stream()
                .filter(p -> p.isActive() && !p.isHasFolded() && p.getChips() > 0)
                .toList();
        long targetBet = game.getCurrentBet();
        for (Player player : deciding) {
            long playerBet = game.getCurrentBettingRound().getBets().getOrDefault(player.getId(), 0L);
            Game.PlayerAction lastAction = game.getLastActions().get(player.getUsername());

            boolean hasActed = lastAction != null && !notAllowedStatus.contains(lastAction);
            if (playerBet < targetBet || (deciding.size() > 1 && !hasActed)) {
                logger.debug("Betting round complete status: false");
                return false;
            }
        }

        logger.debug("Betting round complete status: true");
        return true;
    }

    public void evaluateHandAndAwardPot(Game game) {
        logger.info("Evaluating hands and awarding pot for game with ID: {}", game.getId());

        gameScheduler.cancelGameTimeout(game.getId());
        game.setCurrentPlayerIndex(-1);
        game.setStatus(Game.GameStatus.SHOWDOWN);

        // Only evaluate if there are players still in the hand
        List<Player> activePlayers = game.getPlayers().stream()
                .filter(p -> (p.isActive() || p.isAllIn()) && !p.isHasFolded())
                .toList();

        if (activePlayers.isEmpty()) {
            // Everyone left. Returning here used to leave the table in SHOWDOWN forever.
            logger.warn("Hand in game {} ended with nobody left in it", game.getId());
            finishHand(game);
            return;
        }

        if (activePlayers.size() == 1) {
            // Single player gets all pots
            Player winner = activePlayers.get(0);
            winner.awardPot(game.getPot());

            // Evaluate the winner's hand if they have cards
            if (!winner.getHand().isEmpty() && !game.getCommunityCards().isEmpty()) {
                HandResult result = handEvaluator.evaluateHand(
                        winner.getHand(),
                        game.getCommunityCards());
                winner.setBestHand(result);
            }

            recordHand(game, List.of(winner), null, List.of());

            // Publish game ended event
            eventPublisher.publishEvent(new GameEndedEvent(
                    game.getId(),
                    new Game(game),
                    List.of(winner),
                    winner.getBestHand() // Use the winner's best hand
            ));

            // Reset pot and set status to WAITING
            finishHand(game);

            logger.debug("Single player awarded pot: {}", winner);
            return;
        }

        try {
            for (Player player : activePlayers) {
                HandResult result = handEvaluator.evaluateHand(
                        player.getHand(),
                        game.getCommunityCards());
                player.setBestHand(result);
                logger.debug("Player {} hand evaluated as: {}", player.getUsername(), result.getRank());
            }

            // Process each pot separately
            List<Pot> allPots = new ArrayList<>(game.getPots());
            List<Player> allWinners = new ArrayList<>();
            Map<Player, Long> winningsMap = new HashMap<>();

            for (int potIndex = 0; potIndex < allPots.size(); potIndex++) {
                Pot pot = allPots.get(potIndex);
                long potAmount = pot.getAmount();

                if (potAmount <= 0) {
                    logger.debug("Skipping pot {} with zero amount", potIndex);
                    continue;
                }

                // Find eligible players for this pot
                List<Player> eligiblePlayers = activePlayers.stream()
                        .filter(p -> pot.isPlayerEligible(p.getId()))
                        .toList();

                if (eligiblePlayers.isEmpty()) {
                    eligiblePlayers = activePlayers; // everyone who built this pot has folded or left
                }

                logger.debug("Pot {} has {} eligible players and amount {}",
                        potIndex, eligiblePlayers.size(), potAmount);

                // Find the best hand among eligible players
                HandResult bestResult = null;
                for (Player player : eligiblePlayers) {
                    HandResult result = player.getBestHand();
                    if (bestResult == null || HandEvaluator.compare(result, bestResult) > 0) {
                        bestResult = result;
                    }
                }

                // Find all winners for this pot
                List<Player> potWinners = new ArrayList<>();
                for (Player player : eligiblePlayers) {
                    HandResult result = player.getBestHand();
                    if (HandEvaluator.compare(result, bestResult) == 0) {
                        potWinners.add(player);
                    }
                }

                // Split pot among winners; chips are whole numbers, so the odd chips go one each
                // to the first winners clockwise from the dealer
                long share = potAmount / potWinners.size();
                long oddChips = potAmount % potWinners.size();
                List<Player> paidInOrder = fromLeftOfDealer(game, potWinners);
                for (int i = 0; i < paidInOrder.size(); i++) {
                    Player winner = paidInOrder.get(i);
                    // Track winnings before awarding to avoid modifying player state
                    winningsMap.merge(winner, share + (i < oddChips ? 1 : 0), Long::sum);

                    if (!allWinners.contains(winner)) {
                        allWinners.add(winner);
                    }
                }

                logger.debug("Pot {} ({}) split among {} winners: {}",
                        potIndex,
                        potAmount,
                        potWinners.size(),
                        potWinners.stream().map(Player::getUsername).collect(Collectors.joining(", ")));
            }

            // Now award all accumulated winnings to players
            for (Map.Entry<Player, Long> entry : winningsMap.entrySet()) {
                Player winner = entry.getKey();
                long winAmount = entry.getValue();
                winner.awardPot(winAmount);

                // Set the amount won in the player object for UI display
                winner.setLastWinAmount(winAmount);

                logger.debug("Player {} awarded total of {}", winner.getUsername(), winAmount);
            }

            // Get the best hand from all winners (for display purposes)
            HandResult bestOverallHand = null;
            for (Player winner : allWinners) {
                HandResult winnerHand = winner.getBestHand();
                if (bestOverallHand == null || (winnerHand != null &&
                        HandEvaluator.compare(winnerHand, bestOverallHand) > 0)) {
                    bestOverallHand = winnerHand;
                }
            }

            HandResult shown = bestOverallHand;
            recordHand(game, allWinners, shown, allWinners.stream()
                    .filter(w -> HandEvaluator.compare(w.getBestHand(), shown) == 0).toList());

            // Publish game ended event with all winners
            eventPublisher.publishEvent(new GameEndedEvent(
                    game.getId(),
                    new Game(game),
                    allWinners,
                    bestOverallHand // Use the best overall hand for display
            ));

            // Reset pot and set status to WAITING
            finishHand(game);

        } catch (Exception e) {
            logger.error("Error evaluating hands: {}", e.getMessage(), e);
            // Cannot judge who won, but the chips are real: split the pot evenly rather than destroy
            // it, and still move the game on instead of leaving it stuck forever.
            splitPotEvenlyAsFallback(game, activePlayers);
            finishHand(game);
        }
    }

    /** For the recap. bestHand is null when nobody had to show their cards. */
    private static void recordHand(Game game, List<Player> winners, HandResult bestHand, List<Player> holders) {
        NightRecord night = game.getNightRecord();
        night.setHands(night.getHands() + 1);
        if (game.getPot() > night.getBiggestPot()) {
            night.setBiggestPot(game.getPot());
            night.setBiggestPotBy(names(winners));
        }
        if (bestHand != null
                && (night.getBestHand() == null || HandEvaluator.compare(bestHand, night.getBestHand()) > 0)) {
            night.setBestHand(new HandResult(bestHand));
            night.setBestHandBy(names(holders));
        }
        for (Player p : game.getPlayers()) {
            LedgerEntry entry = game.getLedger().get(p.getUsername());
            if (entry != null && p.getHand() != null && !p.getHand().isEmpty()) {
                entry.setHandsPlayed(entry.getHandsPlayed() + 1);
                if (winners.contains(p)) {
                    entry.setHandsWon(entry.getHandsWon() + 1);
                }
            }
        }
    }

    private static String names(List<Player> players) {
        return players.stream().map(Player::getName).collect(Collectors.joining(" and "));
    }

    private void finishHand(Game game) {
        game.setPot(0);
        game.getPots().clear();
        game.getPots().add(new Pot(0));
        game.removeLeavingPlayers();
        game.setStatus(Game.GameStatus.WAITING);
        gameScheduler.scheduleNextHand(game.getId());
    }

    private void splitPotEvenlyAsFallback(Game game, List<Player> players) {
        if (players.isEmpty()) {
            return;
        }
        long total = game.getPot();
        long share = total / players.size();
        long remainder = total % players.size();
        for (int i = 0; i < players.size(); i++) {
            players.get(i).awardPot(share + (i < remainder ? 1 : 0));
        }
    }

    /** The winners in payout order: clockwise starting with the seat left of the dealer. */
    private List<Player> fromLeftOfDealer(Game game, List<Player> winners) {
        List<Player> seats = game.getPlayers();
        List<Player> ordered = new ArrayList<>();
        for (int i = 1; i <= seats.size(); i++) {
            Player seat = seats.get((game.getDealerPosition() + i) % seats.size());
            if (winners.contains(seat)) {
                ordered.add(seat);
            }
        }
        return ordered;
    }

    public int getActivePlayerCount(Game game) {
        return (int) game.getPlayers().stream()
                .filter(Player::isActive)
                .count();
    }

    private Player findPlayerByUsername(Game game, String playerUsername) {
        return game.getPlayers().stream()
                .filter(p -> p.getUsername().equals(playerUsername))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Player not found"));
    }

    /**
     * Updates the pot amounts at the end of a betting round
     * This ensures that all bets are properly distributed to the appropriate pots
     */
    /**
     * Updates the pot amounts at the end of a betting round
     * Use an incremental approach to correctly handle side pots across multiple
     * rounds
     */
    private void updatePotAmounts(Game game) {
        logger.info("Updating pot amounts for game with ID: {}", game.getId());

        returnUncalledChips(game);

        // 1. Snapshot current round bets
        Map<String, Long> currentRoundBets = new HashMap<>(game.getCurrentBettingRound().getBets());

        // 2. Identify active players for this calculation (anyone who bet > 0 this
        // round)
        List<Player> contributingPlayers = game.getPlayers().stream()
                .filter(p -> currentRoundBets.getOrDefault(p.getId(), 0L) > 0)
                .collect(Collectors.toList());

        if (contributingPlayers.isEmpty()) {
            return;
        }

        // --- Standard Side Pot Distribution ---

        // distinct positive bet amounts sorted
        List<Long> betLevels = currentRoundBets.values().stream()
                .filter(b -> b > 0)
                .distinct()
                .sorted()
                .collect(Collectors.toList());

        long prevLevel = 0;
        for (Long level : betLevels) {
            long contribution = level - prevLevel;
            long levelTotal = 0;
            Set<String> levelEligible = new HashSet<>();

            for (Player p : game.getPlayers()) {
                long pBet = currentRoundBets.getOrDefault(p.getId(), 0L);
                if (pBet >= level) {
                    levelTotal += contribution;
                    // Player is eligible if they are in the pot (not folded)
                    // Note: if they are all-in, they are still eligible for this level if they
                    // contributed
                    if (!p.isHasFolded()) {
                        levelEligible.add(p.getId());
                    }
                } else if (pBet > prevLevel) {
                    // Partial contribution from a player between levels?
                    // This implies pBet is not in betLevels list, which is impossible as betLevels
                    // contains ALL distinct bets.
                }
            }

            if (levelTotal > 0) {
                addToCorrectPot(game, levelTotal, levelEligible);
            }
            prevLevel = level;
        }
    }

    /**
     * Whatever the biggest bettor put in beyond the next biggest bet was never at risk: give it back
     * before the pots are built, so it is not "won" at showdown.
     */
    private void returnUncalledChips(Game game) {
        Map<String, Long> bets = game.getCurrentBettingRound().getBets();
        Player top = game.getPlayers().stream()
                .max(Comparator.comparingLong(p -> bets.getOrDefault(p.getId(), 0L))).orElse(null);
        if (top == null) {
            return;
        }
        long called = game.getPlayers().stream().filter(p -> p != top)
                .mapToLong(p -> bets.getOrDefault(p.getId(), 0L)).max().orElse(0);
        long uncalled = bets.getOrDefault(top.getId(), 0L) - called;
        if (uncalled <= 0) {
            return;
        }
        top.takeBack(uncalled);
        bets.put(top.getId(), called);
        game.setPot(game.getPot() - uncalled);
    }

    private void addToCorrectPot(Game game, long amount, Set<String> eligiblePlayers) {
        // A fold does not split a pot: compare against the players of the last pot who are still in
        Set<String> folded = game.getPlayers().stream().filter(Player::isHasFolded)
                .map(Player::getId).collect(Collectors.toSet());
        Pot last = game.getPots().isEmpty() ? null : game.getPots().get(game.getPots().size() - 1);
        if (last != null) {
            last.getEligiblePlayerIds().removeAll(folded);
        }

        if (last != null && last.getAmount() == 0) {
            last.getEligiblePlayerIds().clear();
            last.getEligiblePlayerIds().addAll(eligiblePlayers);
            last.addAmount(amount);
        } else if (last != null && last.getEligiblePlayerIds().equals(eligiblePlayers)) {
            last.addAmount(amount);
        } else {
            game.getPots().add(new Pot(amount, eligiblePlayers));
        }
    }

    /**
     * Checks if all active players are all-in
     */
    private boolean areAllActivePlayersAllIn(Game game) {
        List<Player> activePlayers = game.getPlayers().stream()
                .filter(Player::isActive)
                .filter(p -> !p.isHasFolded())
                .collect(Collectors.toList());

        // If there's only one active player, they are not considered all-in for this
        // check
        if (activePlayers.size() <= 1) {
            return false;
        }

        // Count how many active players are all-in
        long allInCount = activePlayers.stream()
                .filter(Player::isAllIn)
                .count();

        // If all active players except one are all-in, we consider it an "all players
        // all-in" situation
        // This is because the last player has no one to bet against
        return allInCount >= activePlayers.size() - 1;
    }
}
