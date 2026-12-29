package com.example.backend.service;

import com.example.backend.entity.Club;
import com.example.backend.entity.Game;
import com.example.backend.entity.Night;
import com.example.backend.entity.User;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.LeaderboardRow;
import com.example.backend.model.NightRecord;
import com.example.backend.model.NightResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

class ClubServiceTest extends TableHarness {

    private ClubService service;

    @BeforeEach
    void setUp() {
        when(users.findByUsername(anyString())).thenAnswer(i -> {
            User user = new User();
            user.setUsername(i.getArgument(0));
            user.setName("Name of " + i.getArgument(0));
            return Optional.of(user);
        });
        service = new ClubService(clubs, nights, nightService, users, repo,
                new GameServiceImpl(lifecycle, hands, actions, locks), locks);
    }

    private Night night(String id, String clubId, int daysAgo, NightResult... results) {
        Night n = new Night();
        n.setId(id);
        n.setClubId(clubId);
        n.setHostUsername("ann");
        n.setEndedAt(OffsetDateTime.now(ZoneOffset.UTC).minusDays(daysAgo));
        n.setSmallBlindAmount(25);
        n.setBigBlindAmount(50);
        n.setRecord(new NightRecord());
        n.setResults(new ArrayList<>(List.of(results)));
        nightStore.put(id, n);
        return n;
    }

    private static NightResult result(String username, long net) {
        return new NightResult(username, username, "1", 10000, 10000 + net, 5, 1);
    }

    private static String memberId(Club club, String username) {
        return club.member(username).orElseThrow().getId();
    }

    @Test
    void clubsNeedAGoogleAccount() {
        Club club = service.create("ann", "Thursday Club");

        assertThrows(GameStateException.class, () -> service.create("guest-1", "Club"));
        assertThrows(GameStateException.class, () -> service.join("guest-1", club.getJoinCode()));
        assertThrows(IllegalArgumentException.class, () -> service.create("ann", " x "));
    }

    @Test
    void peopleJoinWithTheLinkOnce() {
        Club club = service.create("ann", "Thursday Club");

        service.join("bob", club.getJoinCode().toLowerCase());
        service.join("bob", club.getJoinCode());

        assertEquals(2, service.get("bob", club.getId()).getMembers().size());
        assertThrows(GameNotFoundException.class, () -> service.join("cat", "NOSUCH22"));
    }

    @Test
    void aClubAndAPersonHaveLimits() {
        Club full = service.create("ann", "Full");
        for (int i = 1; i < ClubService.MAX_MEMBERS; i++) {
            service.join("m" + i, full.getJoinCode());
        }
        assertThrows(GameStateException.class, () -> service.join("late", full.getJoinCode()));

        for (int i = 0; i < ClubService.MAX_CLUBS; i++) {
            service.create("bob", "Club " + i);
        }
        assertThrows(GameStateException.class, () -> service.create("bob", "One more"));
    }

    @Test
    void onlyMembersSeeAClub() {
        Club club = service.create("ann", "Thursday Club");

        assertThrows(AccessDeniedException.class, () -> service.get("bob", club.getId()));
        assertThrows(AccessDeniedException.class, () -> service.nights("bob", club.getId()));
        assertThrows(AccessDeniedException.class, () -> service.leaderboard("bob", club.getId(), null));
        assertThrows(AccessDeniedException.class, () -> service.get(null, club.getId()));
    }

    @Test
    void onlyTheOwnerManagesIt() {
        Club club = service.create("ann", "Thursday Club");
        service.join("bob", club.getJoinCode());
        String id = club.getId();
        String ann = memberId(club, "ann");

        assertThrows(AccessDeniedException.class, () -> service.rename("bob", id, "Mine now"));
        assertThrows(AccessDeniedException.class, () -> service.replaceCode("bob", id));
        assertThrows(AccessDeniedException.class, () -> service.removeMember("bob", id, ann));
        assertThrows(AccessDeniedException.class, () -> service.handOver("bob", id, ann));
        assertThrows(AccessDeniedException.class, () -> service.delete("bob", id));

        service.rename("ann", id, "Friday Club");
        assertEquals("Friday Club", service.get("bob", id).getName());
    }

    @Test
    void aRemovedMemberCannotWalkBackIn() {
        Club club = service.create("ann", "Thursday Club");
        String oldCode = club.getJoinCode();
        service.join("bob", oldCode);

        service.removeMember("ann", club.getId(), memberId(club, "bob"));

        assertThrows(AccessDeniedException.class, () -> service.get("bob", club.getId()));
        assertThrows(GameNotFoundException.class, () -> service.join("bob", oldCode));
    }

    @Test
    void theOwnerHandsOverBeforeLeaving() {
        Club club = service.create("ann", "Thursday Club");
        service.join("bob", club.getJoinCode());

        assertThrows(GameStateException.class, () -> service.leave("ann", club.getId()));
        service.handOver("ann", club.getId(), memberId(club, "bob"));
        service.leave("ann", club.getId());

        assertThrows(AccessDeniedException.class, () -> service.get("ann", club.getId()));
        service.delete("bob", club.getId());
        assertTrue(clubStore.isEmpty());
    }

    @Test
    void theHostSavesTheGroupOnce() {
        night("n", null, 0, result("ann", 500), result("bob", -300), result("guest-1", -200));

        assertThrows(GameStateException.class, () -> service.createFromNight("bob", "n", "Bob's club"));
        Club club = service.createFromNight("ann", "n", "Thursday Club");

        assertEquals(List.of("ann", "bob"), club.getMembers().stream().map(m -> m.getUsername()).toList());
        assertEquals(club.getId(), nightStore.get("n").getClubId());
        assertThrows(GameStateException.class, () -> service.createFromNight("ann", "n", "Again"));
    }

    @Test
    void theLeaderboardAddsUpTheNights() {
        Club club = service.create("ann", "Thursday Club");
        String id = club.getId();
        night("old", id, 40, result("ann", 5000), result("bob", -5000));
        night("new", id, 2, result("ann", -1000), result("bob", 700), result("guest-1", 200), result("bot-1", 100));
        night("other", "another-club", 2, result("ann", 9000));

        List<LeaderboardRow> all = service.leaderboard("ann", id, null);
        assertEquals(2, all.size(), "no guests, no bots");
        assertEquals(new LeaderboardRow("Name of ann", null, true, 2, 4000, 5000), all.get(0));
        assertEquals(new LeaderboardRow("bob", "1", false, 2, -4300, 700), all.get(1));

        List<LeaderboardRow> recent = service.leaderboard("ann", id, 30);
        assertEquals("bob", recent.get(0).name());
        assertEquals(-1000, recent.get(1).net());
    }

    @Test
    void playAgainBringsEveryoneToTheSameTable() {
        Club club = service.create("ann", "Thursday Club");
        night("n", club.getId(), 0, result("ann", 500), result("guest-1", -500));

        Game first = service.playAgain("guest-1", "Asha", "n");
        Game second = service.playAgain("ann", "Ann", "n");

        assertEquals(first.getId(), second.getId());
        assertEquals("guest-1", first.getHostUsername());
        assertEquals(50, first.getBigBlindAmount());
        assertEquals(club.getId(), first.getClubId());
        assertThrows(AccessDeniedException.class, () -> service.playAgain("stranger", "X", "n"));

        lifecycle.closeTable(game(first.getId()));
        assertNotEquals(first.getId(), service.playAgain("ann", "Ann", "n").getId());
    }
}
