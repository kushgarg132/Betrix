package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.Night;
import com.example.backend.model.NightResult;
import com.example.backend.security.GuestProfile;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import static org.junit.jupiter.api.Assertions.*;

/** When a table closes, its results become a night, exactly once. */
class NightRecordTest extends TableHarness {

    private Night close(String id) {
        lifecycle.closeTable(game(id));
        return nightStore.get(id);
    }

    private static long totalNet(Night night) {
        return night.getResults().stream().mapToLong(NightResult::net).sum();
    }

    @Test
    void theRecapMatchesTheLedger() {
        String id = table(5000, 5000, 5000); // p0 button, p1 small blind, p2 big blind
        hands.startNewHand(id);
        bet(id, 300);
        bet(id, 250);
        actions.fold(id, current(id).getId());
        bet(id, 500);
        actions.fold(id, current(id).getId());

        Night night = close(id);

        assertEquals(1, night.getRecord().getHands());
        assertEquals(700, night.getRecord().getBiggestPot(), "300 + 300 + 100, the uncalled 500 went back");
        assertEquals("p1", night.getRecord().getBiggestPotBy());
        assertEquals("p1", night.getResults().get(0).getUsername(), "best result first");
        assertEquals(400, night.getResults().get(0).net());
        assertEquals(1, night.getResults().get(0).getHandsWon());
        assertEquals(0, totalNet(night));
    }

    @Test
    void aHandNobodyHadToShowIsNotTheBestHand() {
        String id = table(5000, 5000, 5000);
        hands.startNewHand(id);
        bet(id, 100);
        bet(id, 50);
        check(id); // the flop is out
        while (game(id).handInProgress()) {
            actions.fold(id, current(id).getId());
        }

        assertNull(close(id).getRecord().getBestHand());
    }

    @Test
    void theBestHandShownAtAShowdownIsKept() {
        String id = table(5000, 5000);
        hands.startNewHand(id);
        bet(id, 50);
        while (game(id).handInProgress()) {
            check(id);
        }

        Night night = close(id);

        assertNotNull(night.getRecord().getBestHand());
        assertNotNull(night.getRecord().getBestHandBy());
    }

    @Test
    void someoneWhoLeftEarlyIsInTheRecap() {
        String id = table(5000, 5000, 5000);
        playAHand(id);
        lifecycle.leaveGame(id, seat(id, "p1").getId());

        Night night = close(id);

        assertEquals(-50, night.resultOf("p1").orElseThrow().net());
        assertEquals(0, totalNet(night));
    }

    @Test
    void comingBackKeepsTheHandsAlreadyPlayed() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));
        playAHand(id);
        lifecycle.leaveGame(id, seat(id, "guest-1").getId());
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));

        assertEquals(1, close(id).resultOf("guest-1").orElseThrow().getHandsPlayed());
    }

    @Test
    void everyoneLeavingMidHandStillAddsUp() {
        String id = table(5000, 5000, 5000);
        game(id).getPlayerByUsername("p2").setBot(true);
        hands.startNewHand(id);
        lifecycle.leaveGame(id, seat(id, "p0").getId());
        lifecycle.leaveGame(id, seat(id, "p1").getId());

        assertNull(game(id), "the table has closed");
        assertEquals(0, totalNet(nightStore.get(id)));
    }

    @Test
    void aTableClosedInAStuckHandSharesThePot() {
        String id = table(5000, 5000, 5000);
        playAHand(id);
        hands.startNewHand(id);
        bet(id, 401);

        assertEquals(0, totalNet(close(id)));
    }

    @Test
    void endingTwiceRecordsOnce() {
        String id = table(5000, 5000);
        playAHand(id);
        Game before = game(id);
        Night night = close(id);
        night.setNextGameId("next");

        lifecycle.closeTable(before);

        assertEquals("next", nightStore.get(id).getNextGameId(), "the first record stands");
    }

    @Test
    void aTableWithoutAHandLeavesNoNight() {
        String id = table(5000, 5000);

        assertNull(close(id));
    }

    @Test
    void anEveningAloneWithBotsIsNotAClubNight() {
        String alone = table(5000, 5000);
        game(alone).setClubId("c");
        String two = table(5000, 5000);
        game(two).setClubId("c");
        com.example.backend.model.Player bot = game(alone).getPlayerByUsername("p1");
        bot.setBot(true);
        bot.setUsername("bot-1");
        game(alone).getLedger().put("bot-1", game(alone).getLedger().remove("p1"));
        playAHand(alone);
        playAHand(two);

        assertNull(close(alone).getClubId());
        assertEquals("c", close(two).getClubId());
    }

    @Test
    void aRecapIsForItsPlayersAndClubMembers() {
        String id = table(5000, 5000);
        playAHand(id);
        close(id);

        assertNotNull(nightService.visible(id, "p0"));
        assertThrows(AccessDeniedException.class, () -> nightService.visible(id, "stranger"));
        assertThrows(AccessDeniedException.class, () -> nightService.visible(id, null));
    }

    @Test
    void ledgerAndRecordNeverLeaveTheServer() throws Exception {
        String id = table(5000, 5000);
        playAHand(id);

        String json = new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules()
                .writeValueAsString(game(id).publicCopy());

        assertFalse(json.contains("nightRecord"));
        assertFalse(json.contains("ledger"));
    }
}
