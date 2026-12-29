package com.example.backend.resolver;

import com.example.backend.entity.Game;
import com.example.backend.entity.Hand;
import com.example.backend.model.Card;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.HandPlayer;
import com.example.backend.model.Player;
import com.example.backend.model.Reaction;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.service.GameNotificationService;
import com.example.backend.service.GameValidatorService;
import com.example.backend.service.HandHistoryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class TableLifeResolverTest {

    private final HandHistoryService history = mock(HandHistoryService.class);
    private final GameNotificationService notifications = mock(GameNotificationService.class);
    private final Game game = new Game(50, 100);
    private long now = 100_000;
    private GameValidatorService validator;
    private TableLifeResolver resolver;

    @BeforeEach
    void setUp() {
        GameRepository repo = mock(GameRepository.class);
        game.getPlayers().add(new Player("Asha", "google-1", 1000));
        game.getPlayers().add(new Player("Ravi", "google-2", 1000));
        when(repo.findById(game.getId())).thenReturn(Optional.of(game));
        validator = new GameValidatorService(repo, mock(UserRepository.class));
        resolver = new TableLifeResolver(history, validator, notifications, () -> now);
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    private static void loginAs(String username) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(username, "x", List.of()));
    }

    private static HandPlayer player(String username, String name, boolean shown) {
        HandPlayer p = new HandPlayer();
        p.setUsername(username);
        p.setName(name);
        p.setCards(List.of(new Card(Card.Suit.SPADES, Card.Rank.ACE), new Card(Card.Suit.SPADES, Card.Rank.KING)));
        p.setShown(shown);
        return p;
    }

    @Test
    void youSeeYourOwnCardsAndTheOnesThatWereShown() throws Exception {
        Hand hand = new Hand();
        hand.setNumber(4);
        hand.setPlayers(List.of(player("google-1", "Asha", false), player("google-2", "Ravi", false),
                player("google-3", "Mina", true)));
        when(history.page("g", "google-1", null)).thenReturn(List.of(hand));
        loginAs("google-1");

        var seen = resolver.hands("g", null);

        assertEquals(List.of(2, 0, 2), seen.get(0).players().stream().map(p -> p.cards().size()).toList());
        assertFalse(new ObjectMapper().findAndRegisterModules().writeValueAsString(seen).contains("google-"));
    }

    @Test
    void oneReactionEveryTwoSeconds() {
        loginAs("google-1");
        assertTrue(resolver.react(game.getId(), Reaction.NICE_HAND));
        now += 1_999;
        assertFalse(resolver.react(game.getId(), Reaction.OUCH));
        loginAs("google-2");
        assertTrue(resolver.react(game.getId(), Reaction.OUCH), "each person has their own two seconds");
        loginAs("google-1");
        now += 1;
        assertTrue(resolver.react(game.getId(), Reaction.OUCH));

        verify(notifications, times(3)).notifyGameUpdate(argThat(u -> u.getType() == GameUpdate.GameUpdateType.REACTION));
    }

    @Test
    void onlySeatedPeopleReact() {
        loginAs("google-7");
        assertThrows(AccessDeniedException.class, () -> resolver.react(game.getId(), Reaction.OUCH));
        verify(notifications, never()).notifyGameUpdate(any());
    }

    @Test
    void anyoneWithTheLinkWatchesExceptWhoeverTheHostRemoved() {
        game.getRemovedUsernames().add("google-9");

        validator.requireViewer(game, "guest-5");
        assertThrows(AccessDeniedException.class, () -> validator.requireViewer(game, "google-9"));
        assertThrows(AccessDeniedException.class, () -> validator.requireViewer(game, null));
        assertThrows(AccessDeniedException.class,
                () -> new SubscriptionResolver(validator).gameUpdated(game.getId(), "google-9"));
    }
}
