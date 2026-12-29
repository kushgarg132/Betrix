package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.BlindPayload;
import com.example.backend.model.Player;
import com.example.backend.security.GuestProfile;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

/** A night of many hands: seats, buy-ins and chips survive leaving, going broke and stepping away. */
class NightTest extends TableHarness {

    private String playerId(String id, String username) {
        return seat(id, username).getId();
    }

    @Test
    void aBrokePlayerKeepsTheSeatButIsNotDealtInUntilARebuy() {
        String id = table(5000, 40, 5000);

        hands.startNewHand(id);
        assertTrue(seat(id, "p1").isSittingOut());
        assertTrue(seat(id, "p1").getHand().isEmpty());
        assertEquals(40, seat(id, "p1").getChips(), "no blind was charged");

        lifecycle.rebuy(id, playerId(id, "p1"));

        assertEquals(10040, seat(id, "p1").getChips());
        assertFalse(seat(id, "p1").isSittingOut());
        assertEquals(allBuyIns(id), allChips(id));
    }

    @Test
    void aSecondTapOnRebuyIsRefused() {
        String id = table(5000, 40, 5000);
        lifecycle.rebuy(id, playerId(id, "p1"));

        assertThrows(RuntimeException.class, () -> lifecycle.rebuy(id, playerId(id, "p1")));

        assertEquals(10040, seat(id, "p1").getChips());
    }

    @Test
    void anAllInPlayerCannotRebuyWhileTheHandIsOn() {
        String id = table(500, 5000, 5000);
        hands.startNewHand(id);
        bet(id, 500);

        assertThrows(RuntimeException.class, () -> lifecycle.rebuy(id, playerId(id, "p0")));
    }

    @Test
    void autoRebuyBuysBackInBeforeTheNextHand() {
        String id = table(5000, 40, 5000);
        game(id).getPlayerByUsername("p1").setAutoRebuy(true);

        hands.startNewHand(id);

        assertFalse(seat(id, "p1").getHand().isEmpty());
        assertEquals(allBuyIns(id), allChips(id));
    }

    @Test
    void botsBuyBackInByThemselves() {
        String id = table(5000, 40);
        game(id).getPlayerByUsername("p1").setBot(true);

        hands.startNewHand(id);

        assertEquals(Game.GameStatus.PRE_FLOP_BETTING, game(id).getStatus());
    }

    @Test
    void leavingAndComingBackReturnsTheSameChipsAndNoNewBuyIn() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));
        game(id).getPlayerByUsername("guest-1").setChips(7300);
        lifecycle.leaveGame(id, playerId(id, "guest-1"));
        assertNull(seat(id, "guest-1"));

        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));

        assertEquals(7300, seat(id, "guest-1").getChips());
        assertEquals(10000, game(id).getLedger().get("guest-1").getBuyIns());
        assertEquals("Asha", seat(id, "guest-1").getName());
        assertEquals("3", seat(id, "guest-1").getAvatar());
    }

    @Test
    void twoPeopleWithTheSameNameCanBeToldApart() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));
        lifecycle.joinGame(id, "guest-2", new GuestProfile("asha", "4"));

        assertEquals("asha 2", seat(id, "guest-2").getName());
    }

    @Test
    void aRemovedPersonCannotSitDownAgainTonight() {
        String id = table(5000, 5000);
        game(id).getRemovedUsernames().add("guest-1");

        assertThrows(RuntimeException.class, () -> lifecycle.joinGame(id, "guest-1", null));
    }

    @Test
    void sittingOutMidHandFinishesTheHandFirst() {
        String id = table(5000, 5000, 5000);
        hands.startNewHand(id);
        String name = current(id).getUsername();

        lifecycle.sitOut(id, current(id).getId());

        assertFalse(seat(id, name).isSittingOut(), "still in this hand");
        actions.fold(id, current(id).getId());
        actions.fold(id, current(id).getId());
        assertEquals(Game.GameStatus.WAITING, game(id).getStatus());
        hands.startNewHand(id);
        assertTrue(seat(id, name).isSittingOut());
    }

    @Test
    void aSeatOpensAfterFifteenMinutesAwayAndTheChipsAreKept() {
        String id = table(5000, 5000, 5000);
        lifecycle.sitOut(id, playerId(id, "p1"));
        game(id).getPlayerByUsername("p1").setSittingOutSince(OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(16));

        hands.startNewHand(id);

        assertNull(seat(id, "p1"));
        assertEquals(5000, game(id).getLedger().get("p1").getChips());
    }

    @Test
    void botsDoNotPlayWhileEveryPersonIsAway() {
        String id = table(5000, 5000, 5000);
        game(id).getPlayerByUsername("p1").setBot(true);
        game(id).getPlayerByUsername("p2").setBot(true);
        lifecycle.sitOut(id, playerId(id, "p0"));

        hands.startNewHand(id);

        assertEquals(Game.GameStatus.WAITING, game(id).getStatus());
        assertNotNull(game(id));
    }

    @Test
    void everyTenthHandAddsTenSecondsToTheTimeBank() {
        String id = table(5000, 5000);
        game(id).setHandsPlayed(9);

        hands.startNewHand(id);

        assertEquals(70000, seat(id, "p0").getTimeBankMs());
    }

    @Test
    void usingTheTimeBankMovesTheDeadline() {
        String id = table(5000, 5000);
        hands.startNewHand(id);
        OffsetDateTime before = game(id).getCurrentPlayerActionDeadline();

        lifecycle.useTimeBank(id, current(id).getId());

        assertTrue(game(id).isUsingTimeBank());
        assertTrue(game(id).getCurrentPlayerActionDeadline().isAfter(before.plusSeconds(20)));
        bet(id, 50);
        assertFalse(game(id).isUsingTimeBank());
    }

    @Test
    void theStakesStayInReachOfTheBuyIn() {
        BlindPayload blinds = new BlindPayload();
        blinds.setSmallBlindAmount(600);
        blinds.setBigBlindAmount(1200);

        assertThrows(IllegalArgumentException.class, () -> lifecycle.createGame(blinds, "p0", null, false, null));
    }

    /** Whatever people do over a night, the chips always equal the buy-ins. */
    @Test
    void chipsAlwaysEqualBuyInsOverAWholeNight() {
        Random rnd = new Random(11);
        org.mockito.Mockito.when(users.findByUsername(org.mockito.ArgumentMatchers.anyString())).thenAnswer(i -> {
            com.example.backend.entity.User user = new com.example.backend.entity.User();
            user.setUsername(i.getArgument(0));
            user.setName(i.getArgument(0));
            return java.util.Optional.of(user);
        });
        for (int night = 0; night < 25; night++) {
            String id = table(10000, 10000, 10000, 10000);
            for (int step = 0; step < 400; step++) {
                String who = "p" + rnd.nextInt(4);
                Player p = seat(id, who);
                int roll = rnd.nextInt(40);
                boolean lastPerson = game(id).getPlayers().stream().filter(x -> !x.isLeaving()).count() <= 2;
                if (roll == 0 && p != null && !lastPerson) {
                    lifecycle.leaveGame(id, p.getId());
                } else if (roll <= 3 && (p == null || p.isLeaving())) {
                    lifecycle.joinGame(id, who, new GuestProfile(who + "x", "1"));
                } else if (roll == 4 && p != null) {
                    lifecycle.sitOut(id, p.getId());
                } else if (game(id).getStatus() == Game.GameStatus.WAITING) {
                    for (Player seated : java.util.List.copyOf(game(id).getPlayers())) {
                        try {
                            if (seated.getChips() < 100) lifecycle.rebuy(id, seated.getId());
                            lifecycle.sitIn(id, seated.getId());
                        } catch (RuntimeException ignored) { /* not allowed right now */ }
                    }
                    hands.startNewHand(id);
                } else if (game(id).getCurrentPlayerIndex() < 0) {
                    hands.executeAllInAction(id);
                } else {
                    long toCall = game(id).getCurrentBet()
                            - game(id).getCurrentBettingRound().getBets().getOrDefault(current(id).getId(), 0L);
                    boolean shove = rnd.nextInt(6) == 0;
                    bet(id, shove ? current(id).getChips() : Math.min(current(id).getChips(), toCall));
                }
                assertEquals(allBuyIns(id), allChips(id), "night " + night + " step " + step);
            }
        }
    }
}
