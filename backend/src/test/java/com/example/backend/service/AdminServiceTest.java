package com.example.backend.service;

import com.example.backend.entity.Club;
import com.example.backend.entity.Game;
import com.example.backend.entity.Night;
import com.example.backend.entity.User;
import com.example.backend.model.NightRecord;
import com.example.backend.model.NightResult;
import com.example.backend.resolver.AdminResolver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Date;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

class AdminServiceTest extends TableHarness {

    private final OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    private AdminService service;

    @BeforeEach
    void setUp() {
        when(repo.findAll()).thenAnswer(i -> List.copyOf(store.values()));
        when(clubs.findAll()).thenAnswer(i -> List.copyOf(clubStore.values()));
        when(nights.findByEndedAtAfter(any())).thenAnswer(i -> nightStore.values().stream()
                .filter(n -> n.getEndedAt().isAfter(i.getArgument(0))).toList());
        when(nights.findByOrderByEndedAtDesc(any())).thenAnswer(i -> nightStore.values().stream()
                .sorted((a, b) -> b.getEndedAt().compareTo(a.getEndedAt())).toList());
        service = new AdminService(repo, nights, clubs, users);
    }

    private void night(String id, String club, int daysAgo, int hands, String... players) {
        Night night = new Night();
        night.setId(id);
        night.setClubId(club);
        night.setStartedAt(now.minusDays(daysAgo).minusHours(2));
        night.setEndedAt(now.minusDays(daysAgo));
        NightRecord record = new NightRecord();
        record.setHands(hands);
        night.setRecord(record);
        Arrays.stream(players).forEach(p -> night.getResults().add(new NightResult(p, p, null, 0, 0, 1, 0)));
        nightStore.put(id, night);
    }

    private static User account(String googleSub, OffsetDateTime since) {
        User user = new User();
        user.setGoogleSub(googleSub);
        user.setRegistrationDate(Date.from(since.toInstant()));
        return user;
    }

    @Test
    void comparesThisWeekWithTheOneBefore() {
        night("a", null, 1, 40, "p1", "p2", "bot-7");
        night("b", null, 3, 10, "p1", "p3");
        night("c", null, 9, 25, "p1", "p2");
        night("d", null, 30, 99, "p1", "p2");
        when(users.findAll()).thenReturn(List.of(account("g1", now.minusDays(2)), account("g2", now.minusDays(10)),
                account(null, now.minusDays(1)))); // an account from the password days

        var overview = service.overview();

        assertEquals(new AdminService.Week(2, 50, 3, 1), overview.thisWeek());
        assertEquals(new AdminService.Week(1, 25, 2, 1), overview.lastWeek());
    }

    @Test
    void showsPrivateTablesAndWhoIsAtThem() {
        String id = table(5000, 5000);
        playAHand(id);

        var table = service.overview().tables().get(0);

        assertFalse(table.publicTable());
        assertEquals(List.of("p0", "p1"), table.players().stream().map(p -> p.name()).toList());
        assertEquals(1, table.hands());
        assertFalse(table.stuck());
    }

    @Test
    void aTableIsStuckWhenATurnRanOutLongAgo() {
        String id = table(5000, 5000);
        hands.startNewHand(id);
        assertFalse(service.overview().tables().get(0).stuck());

        Game game = game(id);
        game.setCurrentPlayerActionDeadline(now.minusMinutes(5));

        assertTrue(service.overview().tables().get(0).stuck());
    }

    @Test
    void clubsSayWhenTheyLastPlayed() {
        Club club = new Club();
        club.setId("c1");
        club.setName("Thursday Club");
        clubStore.put("c1", club);
        night("a", "c1", 1, 40, "p1", "p2");
        when(nights.countByClubId("c1")).thenReturn(1L);
        when(nights.findByClubIdOrderByEndedAtDesc(any(), any())).thenReturn(List.of(nightStore.get("a")));

        var overview = service.overview();

        assertEquals("Thursday Club", overview.nights().get(0).clubName());
        assertEquals(now.minusDays(1), overview.clubs().get(0).lastPlayedAt());
    }

    @Test
    void onlyAdminsMayAsk() throws Exception {
        assertEquals("hasRole('ADMIN')",
                AdminResolver.class.getMethod("adminOverview").getAnnotation(PreAuthorize.class).value());
    }
}
