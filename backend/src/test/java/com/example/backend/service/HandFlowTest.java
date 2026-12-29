package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.event.GameEndedEvent;
import com.example.backend.model.Card;
import com.example.backend.model.Card.Rank;
import com.example.backend.model.Card.Suit;
import com.example.backend.model.Player;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.scheduler.GameScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Whole hands through the real services over an in-memory store that, like Mongo, hands out copies. */
class HandFlowTest {

    private final Map<String, Game> store = new HashMap<>();
    private final List<Object> events = new ArrayList<>();
    private GameScheduler scheduler;
    private BettingManager betting;
    private GameActionService actions;
    private GameLifecycleService lifecycle;
    private GameHandService hands;

    private static Game copyWithDeck(Game g) {
        Game copy = new Game(g);
        copy.setDeck(g.getDeck());
        return copy;
    }

    @BeforeEach
    void setUp() {
        GameRepository repo = mock(GameRepository.class);
        when(repo.findById(anyString())).thenAnswer(i ->
                Optional.ofNullable(store.get(i.<String>getArgument(0))).map(HandFlowTest::copyWithDeck));
        when(repo.save(any(Game.class))).thenAnswer(i -> {
            Game g = i.getArgument(0);
            store.put(g.getId(), copyWithDeck(g));
            return g;
        });
        doAnswer(i -> store.remove(i.<Game>getArgument(0).getId())).when(repo).delete(any(Game.class));
        GameEventPublisher publisher = mock(GameEventPublisher.class);
        doAnswer(i -> events.add(i.getArgument(0))).when(publisher).publishEvent(any());

        scheduler = mock(GameScheduler.class);
        GameValidatorService validator = new GameValidatorService(repo, mock(UserRepository.class));
        betting = new BettingManager(publisher, new HandEvaluator(), scheduler);
        actions = new GameActionService(repo, validator, betting, publisher, scheduler);
        lifecycle = new GameLifecycleService(mock(UserRepository.class), repo, validator, publisher, actions);
        ReflectionTestUtils.setField(lifecycle, "buyIn", 10000L);
        hands = new GameHandService(repo, validator, betting, publisher, lifecycle, scheduler);
    }

    /** A 50/100 table; the first seat gets the button on the next hand. */
    private String table(long... chips) {
        Game g = new Game(50, 100);
        for (int i = 0; i < chips.length; i++) {
            g.getPlayers().add(new Player("p" + i, "p" + i, chips[i]));
        }
        g.setDealerPosition(chips.length - 1);
        store.put(g.getId(), g);
        return g.getId();
    }

    private Game game(String id) {
        return store.get(id);
    }

    private Player current(String id) {
        return game(id).getPlayers().get(game(id).getCurrentPlayerIndex());
    }

    private void bet(String id, long amount) {
        actions.placeBet(id, current(id).getId(), amount);
    }

    private void check(String id) {
        actions.check(id, current(id).getId());
    }

    @Test
    void theHandMovesPastTheFlopWhenOneOfThreePlayersIsAllIn() {
        String id = table(500, 5000, 5000);
        hands.startNewHand(id);
        bet(id, 500);
        bet(id, 450);
        bet(id, 400);
        assertEquals(Game.GameStatus.FLOP_BETTING, game(id).getStatus());

        check(id);
        check(id);

        assertEquals(Game.GameStatus.TURN_BETTING, game(id).getStatus());
    }

    @Test
    void aBigBlindWhoIsAllInFromPostingDoesNotBlockTheHand() {
        String id = table(5000, 100);
        hands.startNewHand(id);

        bet(id, 50); // the small blind calls; nobody is left to act

        verify(scheduler).scheduleAllInAction(id);
        assertEquals(-1, game(id).getCurrentPlayerIndex(), "nobody is on turn during the run-out");
    }

    @Test
    void theSmallBlindStillDecidesWhenTheBigBlindIsAllInFromPosting() {
        String id = table(5000, 100);

        hands.startNewHand(id);

        assertEquals("p0", current(id).getUsername());
    }

    @Test
    void nobodyIsOnTurnWhileTheBoardRunsOut() {
        String id = table(1000, 5000);
        hands.startNewHand(id);
        bet(id, 950);
        bet(id, 900);

        hands.executeAllInAction(id);

        assertEquals(Game.GameStatus.FLOP_BETTING, game(id).getStatus());
        assertEquals(-1, game(id).getCurrentPlayerIndex(), "the player with chips left has nobody to bet against");
    }

    @Test
    void leavingDuringTheRunOutDoesNotCountTheBetsTwice() {
        String id = table(1000, 1000, 5000);
        hands.startNewHand(id);
        bet(id, 1000);
        bet(id, 950);
        bet(id, 900);

        lifecycle.leaveGame(id, game(id).getPlayers().get(0).getId());

        assertEquals(3000, game(id).getPots().stream().mapToLong(p -> p.getAmount()).sum());
        verify(scheduler, times(1)).scheduleAllInAction(id);
    }

    @Test
    void uncalledChipsGoBackAndDoNotMakeTheLoserAWinner() {
        Player a = new Player("a", "a", 100);
        Player b = new Player("b", "b", 1000);
        a.setHand(new ArrayList<>(List.of(new Card(Suit.SPADES, Rank.ACE), new Card(Suit.HEARTS, Rank.ACE))));
        b.setHand(new ArrayList<>(List.of(new Card(Suit.SPADES, Rank.KING), new Card(Suit.HEARTS, Rank.KING))));
        Game g = new Game(50, 100);
        g.getPlayers().addAll(List.of(a, b));
        g.setCommunityCards(new ArrayList<>(List.of(new Card(Suit.CLUBS, Rank.TWO), new Card(Suit.DIAMONDS, Rank.THREE),
                new Card(Suit.CLUBS, Rank.SEVEN), new Card(Suit.DIAMONDS, Rank.EIGHT), new Card(Suit.CLUBS, Rank.NINE))));
        g.setStatus(Game.GameStatus.RIVER_BETTING);
        g.setCurrentPlayerIndex(1);

        betting.placeBet(g, b, 1000, null);
        betting.placeBet(g, a, 100, null);
        betting.handleCurrentBettingRound(g, a.getId());

        GameEndedEvent ended = (GameEndedEvent) events.stream().filter(GameEndedEvent.class::isInstance).findFirst().orElseThrow();
        assertEquals(List.of("a"), ended.getWinners().stream().map(Player::getUsername).toList());
        assertEquals(200, a.getLastWinAmount());
        assertEquals(200, a.getChips());
        assertEquals(900, b.getChips());
        assertEquals(0, b.getLastWinAmount());
        assertEquals(100, b.getCurrentBet(), "only the called chips count as put in");
    }

    @Test
    void aFoldWithoutAnAllInKeepsOnePot() {
        String id = table(5000, 5000, 5000);
        hands.startNewHand(id);
        actions.fold(id, current(id).getId());
        bet(id, 50);
        check(id);
        bet(id, 100);
        bet(id, 100);

        assertEquals(1, game(id).getPots().size());
        assertEquals(400, game(id).getPots().get(0).getAmount());
    }

    @Test
    void aPlayerWhoCannotCoverTheBigBlindIsReallyGoneFromTheNextHand() {
        String id = table(5000, 40, 5000);

        hands.startNewHand(id);

        assertEquals(List.of("p0", "p2"), game(id).getPlayers().stream().map(Player::getUsername).toList());
        assertEquals(Game.GameStatus.PRE_FLOP_BETTING, game(id).getStatus());
    }

    @Test
    void theTableClosesWhenOnlyBotsCouldPlayOn() {
        String id = table(5000, 40, 5000);
        game(id).getPlayers().get(0).setBot(true);
        game(id).getPlayers().get(2).setBot(true);

        hands.startNewHand(id);

        assertNull(game(id));
    }

    @Test
    void theTableClosesWhenTheLastHumanLeavesMidHand() {
        String id = table(5000, 5000, 5000);
        game(id).getPlayers().get(1).setBot(true);
        game(id).getPlayers().get(2).setBot(true);
        hands.startNewHand(id);

        lifecycle.leaveGame(id, game(id).getPlayers().get(0).getId());

        assertNull(game(id));
    }

    @Test
    void aHandNeverStartsOverOneInProgress() {
        String id = table(5000, 5000);
        hands.startNewHand(id);

        assertThrows(RuntimeException.class, () -> hands.startNewHand(id));

        assertEquals(Game.GameStatus.PRE_FLOP_BETTING, game(id).getStatus());
    }

    @Test
    void aSeatedPlayerCanReloadAFullTable() {
        String id = table(1000, 1000, 1000, 1000, 1000);
        lifecycle.joinGame(id, "guest-1");
        assertTrue(game(id).isGameFull());

        Game back = lifecycle.joinGame(id, "guest-1");

        assertTrue(back.hasPlayer("guest-1"));
        assertEquals(6, game(id).getPlayers().size());
    }

    @Test
    void comingBackBeforeTheHandEndsKeepsTheSeat() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1");
        hands.startNewHand(id);
        lifecycle.leaveGame(id, game(id).getPlayerByUsername("guest-1").getId());

        lifecycle.joinGame(id, "guest-1");

        assertFalse(game(id).getPlayerByUsername("guest-1").isLeaving());
    }

    /** Random legal play must always finish the hand and never create or destroy a chip. */
    @Test
    void randomHandsAlwaysFinishAndKeepEveryChip() {
        Random rnd = new Random(7);
        for (int run = 0; run < 400; run++) {
            long[] stacks = new long[2 + rnd.nextInt(5)];
            for (int i = 0; i < stacks.length; i++) {
                stacks[i] = 100 + rnd.nextInt(rnd.nextBoolean() ? 300 : 5000);
            }
            long total = java.util.Arrays.stream(stacks).sum();
            String id = table(stacks);
            hands.startNewHand(id);
            int steps = 0;
            while (game(id).getStatus() != Game.GameStatus.WAITING) {
                assertTrue(++steps < 300, "hand " + run + " never ended, stuck in " + game(id).getStatus());
                if (game(id).getCurrentPlayerIndex() < 0) {
                    hands.executeAllInAction(id);
                } else {
                    randomAction(id, rnd);
                }
            }
            assertEquals(total, game(id).getPlayers().stream().mapToLong(Player::getChips).sum(), "chips in hand " + run);
        }
    }

    private void randomAction(String id, Random rnd) {
        Game g = game(id);
        Player p = current(id);
        long already = g.getCurrentBettingRound().getBets().getOrDefault(p.getId(), 0L);
        long toCall = g.getCurrentBet() - already;
        int roll = rnd.nextInt(10);
        if (roll == 0 && toCall > 0) {
            actions.fold(id, p.getId());
        } else if (roll == 1) {
            actions.placeBet(id, p.getId(), p.getChips());
        } else if (roll <= 3) {
            actions.placeBet(id, p.getId(), Math.min(p.getChips(), toCall + g.getMinRaiseAmount()));
        } else {
            actions.placeBet(id, p.getId(), Math.min(p.getChips(), toCall));
        }
    }
}
