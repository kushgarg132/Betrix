package com.example.backend.resolver;

import com.example.backend.entity.Game;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.model.Player;
import com.example.backend.model.TablePreview;
import com.example.backend.repository.GameEventRepository;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.AuthRateLimiter;
import com.example.backend.service.AutoPlayService;
import com.example.backend.service.GameHostService;
import com.example.backend.service.GameReplayService;
import com.example.backend.service.GameService;
import com.example.backend.service.GameValidatorService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** A private table is found by its code and by the people sitting at it, and by nobody else. */
class TableCodeTest {

    private final GameRepository repo = mock(GameRepository.class);
    private final GameService gameService = mock(GameService.class);
    private Game table;

    @BeforeEach
    void setUp() {
        table = new Game(50, 100);
        table.setCode("ABC234");
        table.setHostName("Asha");
        table.getPlayers().add(new Player("Asha", "guest-a", 10000));
        when(repo.findByCode("ABC234")).thenReturn(Optional.of(table));
        when(gameService.getAllGames()).thenReturn(List.of(table));
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    private static void loginAs(String username) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(username, "x", List.of()));
    }

    @Test
    void anyoneWithTheCodeSeesWhoIsPlaying() {
        TableResolver tables = new TableResolver(repo, mock(GameValidatorService.class), mock(GameHostService.class),
                gameService, mock(AutoPlayService.class), new AuthRateLimiter(100));

        TablePreview seen = tables.tableByCode(" abc234 ");

        assertEquals("Asha", seen.hostName());
        assertEquals("Asha", seen.players().get(0).name());
        assertFalse(seen.isYourGame());
        assertThrows(GameNotFoundException.class, () -> tables.tableByCode("ZZZZZZ"));
    }

    @Test
    void theOpenListShowsPublicTablesAndYourOwn() {
        QueryResolver queries = new QueryResolver(gameService, mock(UserRepository.class),
                mock(GameEventRepository.class), mock(GameReplayService.class), mock(GameValidatorService.class));

        assertTrue(queries.games().isEmpty());
        loginAs("guest-b");
        assertTrue(queries.games().isEmpty());
        loginAs("guest-a");
        assertEquals(1, queries.games().size());

        table.setPublicTable(true);
        SecurityContextHolder.clearContext();
        assertEquals(1, queries.games().size());
    }
}
