package com.example.backend.service;

import com.example.backend.entity.Night;
import com.example.backend.security.GuestProfile;
import com.example.backend.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** "Keep my results": a guest signs in with Google and nothing they did is lost, or taken by anyone else. */
class GuestClaimServiceTest extends TableHarness {

    private final HandHistoryService handHistory = mock(HandHistoryService.class);
    private GuestClaimService service;

    @BeforeEach
    void setUp() {
        JwtTokenProvider tokens = mock(JwtTokenProvider.class);
        when(tokens.validateToken("asha-token")).thenReturn(true);
        when(tokens.getUsernameFromToken("asha-token")).thenReturn("guest-1");
        when(tokens.validateToken("account-token")).thenReturn(true);
        when(tokens.getUsernameFromToken("account-token")).thenReturn("google-9");
        when(repo.findAll()).thenAnswer(i -> List.copyOf(store.values()));
        service = new GuestClaimService(claims, nights, repo, tokens, locks, handHistory);
    }

    private String tableWithAsha() {
        String id = table(5000, 5000);
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3"));
        game(id).setHostUsername("guest-1");
        return id;
    }

    @Test
    void theSeatAndTheChipsMoveInTheMiddleOfAHand() {
        String id = tableWithAsha();
        hands.startNewHand(id);
        var cards = List.copyOf(seat(id, "guest-1").getHand());

        service.claim("asha-token", "google-1");

        assertNull(seat(id, "guest-1"));
        assertEquals(cards, seat(id, "google-1").getHand());
        assertEquals("google-1", game(id).getHostUsername());
        assertEquals(allBuyIns(id), allChips(id));
        while (game(id).handInProgress()) {
            actions.fold(id, current(id).getId());
        }
        lifecycle.closeTable(game(id));
        assertTrue(nightStore.get(id).resultOf("google-1").isPresent());
    }

    @Test
    void finishedNightsMoveToo() {
        String id = tableWithAsha();
        playAHand(id);
        lifecycle.closeTable(game(id));

        service.claim("asha-token", "google-1");

        Night night = nightStore.get(id);
        assertTrue(night.resultOf("guest-1").isEmpty());
        assertEquals("Asha", night.resultOf("google-1").orElseThrow().getName());
        assertEquals("google-1", night.getHostUsername());
        org.mockito.Mockito.verify(handHistory).renamePlayer("guest-1", "google-1");
    }

    @Test
    void onePersonUnderTwoNamesBecomesOneLine() {
        String id = tableWithAsha();
        game(id).seat(new com.example.backend.model.Player("Asha G", "google-1", 10000), 10000);
        hands.startNewHand(id);
        service.claim("asha-token", "google-1"); // already seated as google-1: the guest's seat stays for now
        while (game(id).handInProgress()) {
            actions.fold(id, current(id).getId());
        }

        lifecycle.closeTable(game(id));

        Night night = nightStore.get(id);
        assertTrue(night.resultOf("guest-1").isEmpty());
        assertEquals(20000, night.resultOf("google-1").orElseThrow().getBuyIns());
        assertEquals(0, night.getResults().stream().mapToLong(r -> r.net()).sum());
    }

    @Test
    void aGuestBelongsToTheFirstAccountThatClaimsThem() {
        String id = tableWithAsha();
        service.claim("asha-token", "google-1");
        lifecycle.joinGame(id, "guest-1", new GuestProfile("Asha", "3")); // the old token still works

        service.claim("asha-token", "google-2");

        assertNotNull(seat(id, "guest-1"));
        assertNull(seat(id, "google-2"));
    }

    @Test
    void aBadTokenOrAnAccountsTokenClaimsNothing() {
        tableWithAsha();

        service.claim(null, "google-1");
        service.claim("forged", "google-1");
        service.claim("account-token", "google-1");

        assertTrue(claimStore.isEmpty());
    }

    @Test
    void signingInDoesNotUndoARemoval() {
        String id = table(5000, 5000);
        game(id).getRemovedUsernames().add("guest-1");

        service.claim("asha-token", "google-1");

        assertTrue(game(id).getRemovedUsernames().contains("google-1"));
    }
}
