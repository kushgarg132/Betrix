package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.Hand;
import com.example.backend.event.GameEndedEvent;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.Card;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.HandAction;
import com.example.backend.model.HandPlayer;
import com.example.backend.repository.HandRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Every hand of the night can be looked back at, and nobody learns cards that were never shown. */
class HandHistoryTest extends TableHarness {

    private final Map<String, Hand> handStore = new HashMap<>();
    private HandRepository handRepo;
    private GameNotificationService notifications;
    private HandHistoryService history;

    @BeforeEach
    void setUp() {
        handRepo = mock(HandRepository.class);
        when(handRepo.save(any(Hand.class))).thenAnswer(i -> {
            handStore.put(i.<Hand>getArgument(0).getId(), i.getArgument(0));
            return i.getArgument(0);
        });
        when(handRepo.findById(anyString())).thenAnswer(i -> Optional.ofNullable(handStore.get(i.<String>getArgument(0))));
        when(handRepo.findByPlayersUsername(anyString())).thenAnswer(i -> handStore.values().stream()
                .filter(h -> h.player(i.getArgument(0)).isPresent()).toList());
        notifications = mock(GameNotificationService.class);
        history = new HandHistoryService(handRepo, validator, nightService, notifications, locks);
        doAnswer(i -> {
            if (i.getArgument(0) instanceof GameEndedEvent ended) {
                history.record(ended);
            }
            return null;
        }).when(publisher).publishEvent(any());
    }

    private Hand hand(String id, int number) {
        return handStore.get(id + ":" + number);
    }

    private static HandPlayer player(Hand hand, String username) {
        return hand.player(username).orElseThrow();
    }

    private static List<String> actions(Hand hand) {
        return hand.getActions().stream().map(a -> a.street() + " " + a.name() + " " + a.action() + " " + a.amount()).toList();
    }

    @Test
    void aHandKeepsItsActionsInOrder() {
        String id = table(5000, 5000, 5000);
        hands.startNewHand(id); // p0 has the button and acts first, p1 and p2 post the blinds
        bet(id, 300);
        bet(id, 250);
        actions.fold(id, current(id).getId());
        check(id);
        actions.fold(id, current(id).getId());

        Hand hand = hand(id, 1);
        assertEquals(List.of("PRE_FLOP p1 SMALL_BLIND 50", "PRE_FLOP p2 BIG_BLIND 100", "PRE_FLOP p0 RAISE 300",
                "PRE_FLOP p1 CALL 300", "PRE_FLOP p2 FOLD 0", "FLOP p1 CHECK 0", "FLOP p0 FOLD 0"), actions(hand));
        assertEquals(3, hand.getBoard().size());
        assertEquals(700, hand.getPot());
        assertEquals(700, player(hand, "p1").getWon());
        assertTrue(player(hand, "p0").isFolded());
    }

    @Test
    void theNextHandStartsAFreshList() {
        String id = table(5000, 5000);
        playAHand(id);
        playAHand(id);

        assertEquals(3, hand(id, 1).getActions().size());
        assertEquals(3, hand(id, 2).getActions().size());
    }

    @Test
    void cardsAreShownOnlyByWhoeverReachedTheShowdown() {
        String id = table(5000, 5000, 5000);
        hands.startNewHand(id);
        actions.fold(id, current(id).getId());
        bet(id, 50);
        while (game(id).handInProgress()) {
            check(id);
        }

        Hand hand = hand(id, 1);
        assertFalse(player(hand, "p0").isShown());
        assertTrue(player(hand, "p1").isShown());
        assertTrue(player(hand, "p2").isShown());
        assertNotNull(player(hand, "p1").getRank());
        assertNull(player(hand, "p0").getRank());
    }

    @Test
    void aWinnerNobodyCalledChoosesToShow() {
        String id = table(5000, 5000);
        hands.startNewHand(id);
        String loser = current(id).getUsername();
        String winner = loser.equals("p0") ? "p1" : "p0";
        List<Card> cards = List.copyOf(seat(id, winner).getHand());
        actions.fold(id, current(id).getId());
        assertFalse(player(hand(id, 1), winner).isShown());
        assertNull(player(hand(id, 1), winner).getRank());

        assertThrows(GameStateException.class, () -> history.showCards(id, loser));
        history.showCards(id, winner);

        assertTrue(player(hand(id, 1), winner).isShown());
        ArgumentCaptor<GameUpdate> sent = ArgumentCaptor.forClass(GameUpdate.class);
        verify(notifications).notifyGameUpdate(sent.capture());
        assertEquals(GameUpdate.GameUpdateType.CARDS_SHOWN, sent.getValue().getType());
        assertEquals(Map.of("playerId", seat(id, winner).getId(), "cards", cards), sent.getValue().getPayload());
        assertThrows(GameStateException.class, () -> history.showCards(id, winner), "once is enough");
    }

    @Test
    void theOfferEndsWhenTheNextHandIsDealt() {
        String id = table(5000, 5000);
        playAHand(id);
        String winner = hand(id, 1).getPlayers().stream().filter(p -> p.getWon() > 0).findFirst().orElseThrow().getUsername();
        hands.startNewHand(id);

        assertThrows(GameStateException.class, () -> history.showCards(id, winner));
        verifyNoInteractions(notifications);
    }

    @Test
    void aFailedWriteDoesNotStopTheGame() {
        when(handRepo.save(any(Hand.class))).thenThrow(new RuntimeException("disk full"));
        String id = table(5000, 5000);

        playAHand(id);

        assertEquals(Game.GameStatus.WAITING, game(id).getStatus());
        assertEquals(allBuyIns(id), allChips(id));
    }

    @Test
    void theHandLogStaysOutOfWhatTheTableIsSent() throws Exception {
        String id = table(5000, 5000);
        hands.startNewHand(id);

        assertEquals(2, game(id).getHandLog().size());
        assertTrue(game(id).publicCopy().getHandLog().isEmpty());
        assertEquals(new HandAction("p0", com.example.backend.model.BettingRound.RoundType.PRE_FLOP,
                Game.PlayerAction.SMALL_BLIND, 50), game(id).getHandLog().get(0));
    }

    @Test
    void aGuestWhoSignsInKeepsTheirHands() {
        String id = table(5000, 5000);
        playAHand(id);

        history.renamePlayer("p1", "google-1");

        assertTrue(hand(id, 1).player("google-1").isPresent());
        assertTrue(hand(id, 1).player("p1").isEmpty());
    }
}
