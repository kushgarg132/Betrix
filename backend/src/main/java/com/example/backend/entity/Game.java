package com.example.backend.entity;

import com.example.backend.model.BettingRound;
import com.example.backend.model.Card;
import com.example.backend.model.Deck;
import com.example.backend.model.HandAction;
import com.example.backend.model.LedgerEntry;
import com.example.backend.model.NightRecord;
import com.example.backend.model.Player;
import com.example.backend.model.Pot;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Data
@RequiredArgsConstructor
@Document(collection = "games")
@CompoundIndexes({
    @CompoundIndex(def = "{'status': 1, 'createdAt': -1}", name = "status_createdAt"),
    @CompoundIndex(def = "{'status': 1, 'autoStart': 1}", name = "status_autoStart")
})
public class Game {
    private int MAX_PLAYERS = 6;

    // Default timeout values
    public static final int DEFAULT_PLAYER_ACTION_TIMEOUT_SECONDS = 30;

    @Id
    private String id;
    private List<Player> players;
    private Deck deck;
    private List<Card> communityCards;
    private long pot; // Total pot (sum of all pots)
    private List<Pot> pots; // Multiple pots for side pots
    private GameStatus status;
    private BettingRound currentBettingRound;
    private int dealerPosition;
    private int currentPlayerIndex;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    // Timeout tracking fields
    private OffsetDateTime currentPlayerActionDeadline;
    private OffsetDateTime lastActivityTime;
    private int playerActionTimeoutSeconds = DEFAULT_PLAYER_ACTION_TIMEOUT_SECONDS;
    private boolean autoStart = true;

    // Additional fields required by BettingManager
    private String smallBlindUserId;
    private String bigBlindUserId;
    private long smallBlindAmount;
    private long bigBlindAmount;
    private long currentBet;
    // The smallest a raise may add on top of currentBet: the last full raise's size, or the
    // big blind at the start of a round. 0 means "use the big blind" (games built directly in tests).
    private long minRaiseAmount;
    private Map<String, PlayerAction> lastActions;

    // The night: one Game document from "start a game" until the table closes
    @Indexed(unique = true, sparse = true)
    private String code; // what friends type or open to find the table
    private String clubId; // the club this night belongs to, or null
    private String hostUsername;
    private String hostName;
    private boolean publicTable; // listed for everyone; otherwise only people with the code find it
    private boolean paused; // no new hand until the host starts it
    private boolean ending; // close the table once the current hand is over
    private long nextSmallBlind; // 0: the blinds stay as they are
    private long nextBigBlind;
    private boolean usingTimeBank;
    private int handsPlayed;
    @JsonIgnore
    private Map<String, LedgerEntry> ledger = new LinkedHashMap<>(); // by username, everyone who sat down tonight
    @JsonIgnore
    private NightRecord nightRecord = new NightRecord();
    @JsonIgnore
    private List<HandAction> handLog = new ArrayList<>(); // this hand's actions, for the hand history
    @JsonIgnore
    private Set<String> removedUsernames = new HashSet<>();

    public enum GameStatus {
        WAITING, STARTING, PRE_FLOP_BETTING, FLOP_BETTING, TURN_BETTING, RIVER_BETTING, SHOWDOWN, FINISHED
    }

    public enum PlayerAction {
        NONE, FOLD, CHECK, SMALL_BLIND, BIG_BLIND, CALL, RAISE, ALL_IN, AUTO_FOLD
    }

    public Game(int smallBlindAmount, int bigBlindAmount) {
        this.id = UUID.randomUUID().toString();
        this.players = new ArrayList<>();
        this.deck = new Deck();
        this.communityCards = new ArrayList<>();
        this.pot = 0;
        this.pots = new ArrayList<>();
        this.pots.add(new Pot(0)); // Main pot
        this.status = GameStatus.WAITING;
        this.currentBettingRound = new BettingRound();
        this.dealerPosition = 0;
        this.currentPlayerIndex = -1;
        this.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
        this.currentBet = 0;
        this.lastActions = new HashMap<>();
        this.smallBlindAmount = smallBlindAmount;
        this.bigBlindAmount = bigBlindAmount;
        this.lastActivityTime = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public Game(Game game) {
        this.id = game.getId() != null ? game.getId() : UUID.randomUUID().toString();
        this.players = new ArrayList<>();
        game.getPlayers().forEach(p -> {
            this.players.add(new Player(p));
        });
        this.deck = new Deck();
        this.communityCards = game.getCommunityCards() != null ? new ArrayList<>(game.getCommunityCards())
                : new ArrayList<>();
        this.pot = game.getPot();
        this.pots = game.getPots() != null ? new ArrayList<>(game.getPots()) : new ArrayList<>();
        if (this.pots.isEmpty()) {
            this.pots.add(new Pot(0)); // Main pot
        }
        this.status = game.getStatus() != null ? game.getStatus() : GameStatus.WAITING;
        this.currentBettingRound = game.getCurrentBettingRound();
        this.dealerPosition = game.getDealerPosition();
        this.currentPlayerIndex = game.getCurrentPlayerIndex(); // -1: nobody is on turn
        this.createdAt = game.getCreatedAt() != null ? game.getCreatedAt() : OffsetDateTime.now(ZoneOffset.UTC);
        this.updatedAt = game.getUpdatedAt() != null ? game.getUpdatedAt() : OffsetDateTime.now(ZoneOffset.UTC);
        this.currentBet = game.getCurrentBet() != -1 ? game.getCurrentBet() : 0;
        this.minRaiseAmount = game.getMinRaiseAmount();
        this.lastActions = game.getLastActions() != null ? new HashMap<>(game.getLastActions()) : new HashMap<>();
        this.smallBlindAmount = game.getSmallBlindAmount();
        this.bigBlindAmount = game.getBigBlindAmount();
        this.MAX_PLAYERS = game.getMAX_PLAYERS();
        this.smallBlindUserId = game.getSmallBlindUserId();
        this.bigBlindUserId = game.getBigBlindUserId();
        this.currentPlayerActionDeadline = game.getCurrentPlayerActionDeadline();
        this.lastActivityTime = game.getLastActivityTime() != null ? game.getLastActivityTime()
                : OffsetDateTime.now(ZoneOffset.UTC);
        this.playerActionTimeoutSeconds = game.getPlayerActionTimeoutSeconds();
        this.autoStart = game.isAutoStart();
        this.code = game.getCode();
        this.clubId = game.getClubId();
        this.hostUsername = game.getHostUsername();
        this.hostName = game.getHostName();
        this.publicTable = game.isPublicTable();
        this.paused = game.isPaused();
        this.ending = game.isEnding();
        this.nextSmallBlind = game.getNextSmallBlind();
        this.nextBigBlind = game.getNextBigBlind();
        this.usingTimeBank = game.isUsingTimeBank();
        this.handsPlayed = game.getHandsPlayed();
        game.getLedger().forEach((username, entry) -> this.ledger.put(username, new LedgerEntry(entry)));
        this.nightRecord = new NightRecord(game.getNightRecord());
        this.handLog.addAll(game.getHandLog());
        this.removedUsernames.addAll(game.getRemovedUsernames());
    }

    // Running total only. The per-pot split (main/side pots) is built once per betting round
    // in BettingManager.updatePotAmounts; adding to pots here as well double-counted every bet.
    public void addToPot(long amount) {
        if (amount <= 0) {
            return; // Ignore zero or negative amounts
        }
        this.pot += amount;
    }

    // Create a side pot when a player goes all-in
    public void createSidePot(long amount, List<Player> eligiblePlayers) {
        Pot sidePot = new Pot(amount);
        eligiblePlayers.forEach(p -> sidePot.addEligiblePlayer(p.getId()));
        pots.add(sidePot);
    }

    // Get the main pot
    public Pot getMainPot() {
        if (pots.isEmpty()) {
            Pot mainPot = new Pot(0);
            pots.add(mainPot);
            return mainPot;
        }
        return pots.get(0);
    }

    // Get all side pots
    public List<Pot> getSidePots() {
        if (pots.size() <= 1) {
            return new ArrayList<>();
        }
        return pots.subList(1, pots.size());
    }

    public boolean isPlayersTurn(String playerId) {
        if (currentPlayerIndex < 0 || currentPlayerIndex >= players.size()) {
            return false;
        }
        return players.get(currentPlayerIndex).getId().equals(playerId);
    }

    /** Adds a player who has bought in for this much tonight, now or earlier. */
    public void seat(Player player, long buyIns) {
        players.add(player);
        LedgerEntry before = ledger.get(player.getUsername());
        ledger.put(player.getUsername(), new LedgerEntry(player.getName(), player.getAvatar(), buyIns,
                player.getChips(), before == null ? 0 : before.getHandsPlayed(),
                before == null ? 0 : before.getHandsWon()));
    }

    /** More chips from the bank, on the player's account. */
    public void buyIn(Player player, long amount) {
        player.setChips(player.getChips() + amount);
        LedgerEntry entry = ledger.get(player.getUsername());
        if (entry != null) {
            entry.setBuyIns(entry.getBuyIns() + amount);
        }
    }

    /**
     * A guest became an account: seat, chips and host role move along. Returns false when the guest is not at this
     * table, or the account already is; two lines of one person are merged when the night is recorded.
     */
    public boolean renamePlayer(String from, String to) {
        boolean banned = removedUsernames.contains(from) && removedUsernames.add(to);
        if (!ledger.containsKey(from) || ledger.containsKey(to)) {
            return banned;
        }
        ledger.put(to, ledger.remove(from));
        Player seated = getPlayerByUsername(from);
        if (seated != null) {
            seated.setUsername(to);
        }
        if (from.equals(hostUsername)) {
            hostUsername = to;
        }
        if (from.equals(smallBlindUserId)) {
            smallBlindUserId = to;
        }
        if (from.equals(bigBlindUserId)) {
            bigBlindUserId = to;
        }
        if (lastActions.containsKey(from)) {
            lastActions.put(to, lastActions.remove(from));
        }
        return true;
    }

    /** When the host has left, whoever has been seated longest takes over. Never a bot. */
    public void passHostIfGone() {
        Player host = getPlayerByUsername(hostUsername);
        if (host != null && !host.isLeaving()) {
            return;
        }
        players.stream().filter(p -> !p.isBot() && !p.isLeaving()).findFirst().ifPresent(p -> {
            hostUsername = p.getUsername();
            hostName = p.getName();
        });
    }

    public boolean handInProgress() {
        return status != GameStatus.WAITING && status != GameStatus.FINISHED;
    }

    /** Called when a hand is over: seats that were left mid-hand are cleared. */
    public void removeLeavingPlayers() {
        players.stream().filter(Player::isLeaving).map(Player::getId).toList().forEach(this::removePlayer);
    }

    /** Removes a player by id, keeping the turn and dealer pointers on the same people. */
    public void removePlayer(String playerId) {
        int idx = -1;
        for (int i = 0; i < players.size(); i++) {
            if (players.get(i).getId().equals(playerId)) {
                idx = i;
                break;
            }
        }
        if (idx < 0) {
            return;
        }
        Player gone = players.remove(idx);
        LedgerEntry entry = ledger.get(gone.getUsername());
        if (entry != null) {
            entry.setChips(gone.getChips());
        }
        if (idx < currentPlayerIndex) {
            currentPlayerIndex--;
        }
        if (idx < dealerPosition) {
            dealerPosition--;
        }
        if (!players.isEmpty()) {
            dealerPosition %= players.size();
            if (currentPlayerIndex >= players.size()) {
                currentPlayerIndex = 0;
            }
        }
    }

    public boolean isGameFull() {
        return players.size() >= MAX_PLAYERS;
    }

    public boolean getIsGameFull() {
        return isGameFull();
    }

    public int getPlayerCount() {
        return players != null ? players.size() : 0;
    }

    public int getMaxPlayers() {
        return MAX_PLAYERS;
    }

    /** Hole cards are turned face up only at a real showdown: two or more players still in the hand. */
    public boolean showdownRevealsHands() {
        return status == GameStatus.SHOWDOWN && players.stream()
                .filter(p -> !p.isHasFolded() && p.getHand() != null && !p.getHand().isEmpty())
                .count() > 1;
    }

    /** A copy safe to show or store for everyone: no deck, and hole cards only where showdownRevealsHands allows. */
    public Game publicCopy() {
        Game copy = new Game(this);
        boolean reveal = copy.showdownRevealsHands();
        copy.getPlayers().forEach(p -> {
            if (!reveal || p.isHasFolded()) {
                p.hideDetails();
            }
            p.hidePlans();
        });
        copy.setDeck(null);
        copy.setLedger(new LinkedHashMap<>());
        copy.setRemovedUsernames(new HashSet<>());
        copy.setHandLog(new ArrayList<>());
        return copy;
    }

    /** A table without people closes; bots do not play on among themselves. */
    public boolean hasNoPeople() {
        return players.stream().allMatch(p -> p.isBot() || p.isLeaving());
    }

    public boolean hasPlayer(String username) {
        return players.stream().anyMatch(p -> p.getUsername().equals(username));
    }

    public Player getPlayerByUsername(String username) {
        return players.stream().filter(p -> p.getUsername().equals(username)).findFirst().orElse(null);
    }

    public Player getPlayerById(String playerId) {
        return players.stream().filter(p -> p.getId().equals(playerId)).findFirst().orElse(null);
    }

    public void moveToNextPlayer() {
        int itr = 0;
        do {
            currentPlayerIndex = (currentPlayerIndex + 1) % players.size();
        } while (++itr < players.size() && (!players.get(currentPlayerIndex).isActive() ||
                players.get(currentPlayerIndex).isHasFolded() ||
                players.get(currentPlayerIndex).isAllIn()));

        // Just update the last activity time, but don't set the deadline
        // as we'll do that separately when needed
        updateCurrentPlayerActionDeadline();
        updateLastActivityTime();
    }

    /**
     * Updates the current player's action deadline
     */
    public void updateCurrentPlayerActionDeadline() {
        this.currentPlayerActionDeadline = OffsetDateTime.now(ZoneOffset.UTC).plusSeconds(playerActionTimeoutSeconds);
        this.usingTimeBank = false;
    }

    /**
     * Updates the last activity timestamp
     */
    public void updateLastActivityTime() {
        this.lastActivityTime = OffsetDateTime.now(ZoneOffset.UTC);
    }

    /**
     * Checks if the current player's action timeout has expired
     */
    public boolean isCurrentPlayerActionTimedOut() {
        if (this.currentPlayerActionDeadline == null) {
            return false;
        }
        return OffsetDateTime.now(ZoneOffset.UTC).isAfter(this.currentPlayerActionDeadline);
    }

    /**
     * Checks if the current player is in the warning period before timeout
     * 
     * @param warningSeconds seconds before timeout when warning should appear
     * @return true if the player is in warning period
     */
    public boolean isCurrentPlayerInTimeoutWarningPeriod(int warningSeconds) {
        if (this.currentPlayerActionDeadline == null) {
            return false;
        }
        OffsetDateTime warningThreshold = this.currentPlayerActionDeadline.minusSeconds(warningSeconds);
        return OffsetDateTime.now(ZoneOffset.UTC).isAfter(warningThreshold) && !isCurrentPlayerActionTimedOut();
    }

    /**
     * Checks if game can auto-start when enough players join
     */
    public boolean canAutoStart() {
        return this.autoStart && !this.paused &&
                this.status == GameStatus.WAITING &&
                this.players.size() >= 2;
    }

    private boolean isDealtIn(Player p) {
        return !p.isSittingOut() && p.getChips() > 0;
    }

    /** The next seat after {@code from} that is dealt in, going clockwise. */
    private int nextDealtIn(int from) {
        for (int i = 1; i <= players.size(); i++) {
            int seat = (from + i) % players.size();
            if (isDealtIn(players.get(seat))) {
                return seat;
            }
        }
        return from;
    }

    public void resetForNewHand() {
        deck = new Deck();
        communityCards.clear();
        pot = 0;
        minRaiseAmount = bigBlindAmount;
        pots.clear();
        pots.add(new Pot(0)); // Reset with a fresh main pot
        currentBettingRound = new BettingRound();
        currentBet = 0;
        lastActions.clear();
        handLog.clear();
        players.forEach(Player::reset);
        // The button and blinds only move between players who are dealt in (not sitting out, have chips)
        dealerPosition = nextDealtIn(dealerPosition);

        int smallBlindPosition;
        int bigBlindPosition;
        if (players.stream().filter(this::isDealtIn).count() == 2) {
            // heads-up: the button posts the small blind
            smallBlindPosition = dealerPosition;
            bigBlindPosition = nextDealtIn(dealerPosition);
        } else {
            smallBlindPosition = nextDealtIn(dealerPosition);
            bigBlindPosition = nextDealtIn(smallBlindPosition);
        }

        smallBlindUserId = players.get(smallBlindPosition).getUsername();
        bigBlindUserId = players.get(bigBlindPosition).getUsername();

        // posting the small blind moves the turn on to the big blind, then to the first to act
        currentPlayerIndex = smallBlindPosition;

        updateLastActivityTime();
        updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    public void setupNextRound() {
        currentBettingRound = new BettingRound();
        currentBet = 0;
        minRaiseAmount = bigBlindAmount;

        // Reset player actions for the new round
        for (Player player : players) {
            if (player.isActive()) {
                lastActions.put(player.getUsername(), PlayerAction.NONE);
            }
        }

        // Set first player to act (after dealer in post-flop rounds)
        int firstToActIdx = (dealerPosition + 1) % players.size();
        int idx = 0;
        while (idx < players.size() && (!players.get(firstToActIdx).isActive() ||
                players.get(firstToActIdx).isHasFolded() ||
                players.get(firstToActIdx).isAllIn())) {
            firstToActIdx = (firstToActIdx + 1) % players.size();
            idx++;
        }
        currentPlayerIndex = firstToActIdx;

        // Set timeout for next player action
        updateCurrentPlayerActionDeadline();
        updateLastActivityTime();
    }
}