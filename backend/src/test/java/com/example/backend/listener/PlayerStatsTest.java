package com.example.backend.listener;

import com.example.backend.entity.Game;
import com.example.backend.entity.User;
import com.example.backend.event.GameEndedEvent;
import com.example.backend.model.Card;
import com.example.backend.model.Player;
import com.example.backend.repository.UserRepository;
import com.example.backend.service.BotService;
import com.example.backend.service.GameNotificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Profile numbers after a hand: winners gain what they took minus what they put in, losers lose their bets. */
class PlayerStatsTest {

    private final UserRepository users = mock(UserRepository.class);

    private User user(String name) {
        User u = new User();
        u.setUsername(name);
        when(users.findByUsername(name)).thenReturn(Optional.of(u));
        return u;
    }

    private static Player seat(String name, long bet, boolean dealtIn) {
        Player p = new Player(name, name, 5000);
        p.placeBet(bet);
        if (dealtIn) {
            p.addCard(new Card(Card.Suit.SPADES, Card.Rank.ACE));
            p.addCard(new Card(Card.Suit.HEARTS, Card.Rank.ACE));
        }
        return p;
    }

    @Test
    void netResultCountsWhatWasPutInAndOnlyDealtInPlayersPlayTheHand() {
        User winner = user("winner");
        User loser = user("loser");
        User away = user("away");
        Player w = seat("winner", 300, true);
        w.awardPot(600);
        Game g = new Game(50, 100);
        g.getPlayers().addAll(List.of(w, seat("loser", 300, true), seat("away", 0, false)));

        new GameEventLogger(mock(MongoTemplate.class), new ObjectMapper(), mock(GameNotificationService.class),
                mock(BotService.class), users).onGameEnded(new GameEndedEvent(g.getId(), g, List.of(w), null));

        assertEquals(300, winner.getNetProfit());
        assertEquals(-300, loser.getNetProfit());
        assertEquals(1, loser.getHandsPlayed());
        assertEquals(0, away.getHandsPlayed());
    }
}
