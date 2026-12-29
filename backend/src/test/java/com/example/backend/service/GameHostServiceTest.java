package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.model.BlindPayload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GameHostServiceTest extends TableHarness {

    private GameHostService host;

    @BeforeEach
    void setUp() {
        host = new GameHostService(repo, validator, new GameServiceImpl(lifecycle, hands, actions, locks),
                lifecycle, mock(BotService.class), publisher, locks);
    }

    @Test
    void onlyTheHostControlsTheTable() {
        String id = table(5000, 5000);

        assertThrows(AccessDeniedException.class, () -> host.start(id, "p1"));
        assertThrows(AccessDeniedException.class, () -> host.setPaused(id, "p1", true));
        assertThrows(AccessDeniedException.class, () -> host.setBlinds(id, "p1", 100, 200));
        assertThrows(AccessDeniedException.class, () -> host.removePlayer(id, "p1", seat(id, "p0").getId()));
        assertThrows(AccessDeniedException.class, () -> host.setPublic(id, "p1", true));
        assertThrows(AccessDeniedException.class, () -> host.endNight(id, "p1"));
        assertThrows(AccessDeniedException.class, () -> host.endNight(id, null));
    }

    @Test
    void aNewTableWaitsForTheHostToStart() {
        BlindPayload blinds = new BlindPayload();
        blinds.setSmallBlindAmount(50);
        blinds.setBigBlindAmount(100);
        Game g = lifecycle.createGame(blinds, "guest-h", "Asha", false, null);
        lifecycle.joinGame(g.getId(), "guest-h", null);
        assertThrows(RuntimeException.class, () -> host.start(g.getId(), "guest-h"), "one player is not enough");
        lifecycle.joinGame(g.getId(), "guest-2", null);

        hands.startNewHand(g.getId());
        assertEquals(Game.GameStatus.WAITING, game(g.getId()).getStatus(), "not started by itself");

        host.start(g.getId(), "guest-h");
        assertEquals(Game.GameStatus.PRE_FLOP_BETTING, game(g.getId()).getStatus());
    }

    @Test
    void aPauseHoldsTheNextHand() {
        String id = table(5000, 5000);
        host.setPaused(id, "p0", true);
        hands.startNewHand(id);
        assertEquals(Game.GameStatus.WAITING, game(id).getStatus());
    }

    @Test
    void newBlindsApplyFromTheNextHand() {
        String id = table(5000, 5000);
        hands.startNewHand(id);
        host.setBlinds(id, "p0", 100, 200);
        assertEquals(100, game(id).getBigBlindAmount());

        actions.fold(id, current(id).getId());
        hands.startNewHand(id);

        assertEquals(200, game(id).getBigBlindAmount());
    }

    @Test
    void aRemovedPlayerLeavesAndIsBarred() {
        String id = table(5000, 5000, 5000);

        host.removePlayer(id, "p0", seat(id, "p1").getId());

        assertNull(seat(id, "p1"));
        assertTrue(game(id).getRemovedUsernames().contains("p1"));
        assertThrows(RuntimeException.class, () -> host.removePlayer(id, "p0", seat(id, "p0").getId()));
    }

    @Test
    void aPlayerRemovedDuringAHandCannotComeBackByReloading() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1", null);
        hands.startNewHand(id);

        host.removePlayer(id, "p0", seat(id, "guest-1").getId());
        assertThrows(RuntimeException.class, () -> lifecycle.joinGame(id, "guest-1", null));
        while (game(id).handInProgress()) {
            actions.fold(id, current(id).getId());
        }

        assertNull(seat(id, "guest-1"));
    }

    @Test
    void endingTheNightLetsTheHandFinish() {
        String id = table(5000, 5000);
        hands.startNewHand(id);

        host.endNight(id, "p0");
        assertNotNull(game(id));
        actions.fold(id, current(id).getId());
        hands.startNewHand(id);

        assertNull(game(id));
    }

    @Test
    void endingBetweenHandsClosesAtOnce() {
        String id = table(5000, 5000);
        host.endNight(id, "p0");
        assertNull(game(id));
    }

    @Test
    void whenTheHostLeavesMidHandTheLongestSeatedPersonTakesOver() {
        String id = table(5000, 5000, 5000);
        game(id).getPlayerByUsername("p1").setBot(true);
        hands.startNewHand(id);

        lifecycle.leaveGame(id, seat(id, "p0").getId());

        assertEquals("p2", game(id).getHostUsername());
    }
}
