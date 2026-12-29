package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.AutoAction;
import com.example.backend.model.AutoOptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.TaskScheduler;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

/** Seats at a three-handed 50/100 table: p0 button (first to act), p1 small blind, p2 big blind. */
class AutoPlayServiceTest extends TableHarness {

    private AutoPlayService auto;
    private String id;

    @BeforeEach
    void setUp() {
        auto = new AutoPlayService(repo, validator, new GameServiceImpl(lifecycle, hands, actions, locks),
                mock(GameNotificationService.class), mock(TaskScheduler.class), locks);
        id = table(5000, 5000, 5000);
        hands.startNewHand(id);
    }

    private void set(String who, AutoAction action, long callAmount) {
        auto.set(id, who, new AutoOptions(action, callAmount, null));
    }

    private void play(String who) {
        auto.play(id, seat(id, who).getId());
    }

    private AutoAction option(String who) {
        return seat(id, who).getAutoAction();
    }

    @Test
    void checkFoldFoldsToABetAndIsUsedOnce() {
        set("p1", AutoAction.CHECK_FOLD, 0);
        bet(id, 100);
        play("p1");
        assertTrue(seat(id, "p1").isHasFolded());
        assertEquals(AutoAction.NONE, option("p1"));
    }

    @Test
    void checkFoldChecksWhenItIsFree() {
        set("p2", AutoAction.CHECK_FOLD, 0);
        bet(id, 100);
        bet(id, 50);
        play("p2");
        assertFalse(seat(id, "p2").isHasFolded());
        assertEquals(Game.GameStatus.FLOP_BETTING, game(id).getStatus());
    }

    @Test
    void checkWaitsForThePlayerOnceSomeoneBets() {
        set("p2", AutoAction.CHECK, 0);
        bet(id, 300);
        bet(id, 250);
        play("p2");
        assertEquals("p2", current(id).getUsername(), "still their decision");
        assertEquals(AutoAction.NONE, option("p2"));
    }

    @Test
    void callPaysTheAmountItWasSetFor() {
        set("p1", AutoAction.CALL, 50);
        bet(id, 100);
        play("p1");
        assertEquals(4900, seat(id, "p1").getChips());
        assertEquals("p2", current(id).getUsername());
    }

    @Test
    void callWaitsWhenTheBetWasRaised() {
        set("p1", AutoAction.CALL, 50);
        bet(id, 300);
        play("p1");
        assertEquals("p1", current(id).getUsername());
        assertEquals(4950, seat(id, "p1").getChips());
        assertEquals(AutoAction.NONE, option("p1"));
    }

    @Test
    void callAnyGoesAllInIfItMust() {
        set("p1", AutoAction.CALL_ANY, 0);
        bet(id, 5000);
        play("p1");
        assertEquals(0, seat(id, "p1").getChips());
    }

    @Test
    void optionsAreForWaitingNotForYourOwnTurn() {
        assertThrows(RuntimeException.class, () -> set("p0", AutoAction.CALL_ANY, 0));
        assertThrows(RuntimeException.class, () -> set("stranger", AutoAction.CHECK, 0));
    }

    @Test
    void anUnusedOptionIsGoneNextHandButAutoRebuyStays() {
        set("p2", AutoAction.CALL_ANY, 0);
        auto.set(id, "p2", new AutoOptions(null, 0, true));
        actions.fold(id, current(id).getId());
        actions.fold(id, current(id).getId());
        hands.startNewHand(id);
        assertEquals(AutoAction.NONE, option("p2"));
        assertTrue(seat(id, "p2").isAutoRebuy());
    }

    @Test
    void nothingAboutYourPlansReachesTheTable() throws Exception {
        set("p2", AutoAction.CALL_ANY, 0);
        String json = new com.fasterxml.jackson.databind.ObjectMapper()
                .registerModule(new com.fasterxml.jackson.datatype.jsr310.JavaTimeModule())
                .writeValueAsString(game(id).publicCopy());
        assertFalse(json.toLowerCase().contains("auto\"") || json.contains("autoAction") || json.contains("CALL_ANY"), json);
        assertFalse(json.contains("ledger") || json.contains("removedUsernames"), json);
    }
}
