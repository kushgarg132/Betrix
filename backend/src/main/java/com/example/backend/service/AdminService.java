package com.example.backend.service;

import com.example.backend.entity.Club;
import com.example.backend.entity.Game;
import com.example.backend.entity.Night;
import com.example.backend.model.NightResult;
import com.example.backend.model.TablePreview;
import com.example.backend.repository.ClubRepository;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.NightRepository;
import com.example.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** What the owner of the site sees: is it used, and is anything stuck. Never anyone's cards. */
@Service
@RequiredArgsConstructor
public class AdminService {

    private static final int RECENT = 10;

    private final GameRepository games;
    private final NightRepository nights;
    private final ClubRepository clubs;
    private final UserRepository users;

    public record Overview(Week thisWeek, Week lastWeek, List<Table> tables, List<PastNight> nights,
            List<ClubLine> clubs) {
    }

    public record Week(int nights, int hands, int people, int newAccounts) {
    }

    /** {@code stuck}: somebody's turn ran out minutes ago and the game did not move on. */
    public record Table(String id, String hostName, String clubName, boolean publicTable, boolean playing, boolean stuck,
            int hands, long smallBlindAmount, long bigBlindAmount, OffsetDateTime createdAt,
            List<TablePreview.Guest> players) {
    }

    public record PastNight(String id, String clubName, OffsetDateTime startedAt, OffsetDateTime endedAt, int hands,
            List<String> people) {
    }

    public record ClubLine(String id, String name, int members, long nights, OffsetDateTime lastPlayedAt) {
    }

    // ponytail: reads every club, account and open table; page it when there are thousands
    public Overview overview() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        OffsetDateTime weekAgo = now.minusWeeks(1);
        OffsetDateTime twoWeeksAgo = now.minusWeeks(2);
        List<Club> allClubs = clubs.findAll();
        Map<String, String> clubNames = allClubs.stream().collect(Collectors.toMap(Club::getId, Club::getName));
        List<Night> recent = nights.findByEndedAtAfter(twoWeeksAgo);
        List<OffsetDateTime> joined = users.findAll().stream()
                .filter(u -> u.getGoogleSub() != null && u.getRegistrationDate() != null)
                .map(u -> u.getRegistrationDate().toInstant().atOffset(ZoneOffset.UTC)).toList();
        Predicate<OffsetDateTime> thisWeek = t -> t.isAfter(weekAgo);
        Predicate<OffsetDateTime> lastWeek = t -> !t.isAfter(weekAgo) && t.isAfter(twoWeeksAgo);

        return new Overview(week(recent, joined, thisWeek), week(recent, joined, lastWeek),
                games.findAll().stream().map(g -> table(g, clubNames.get(g.getClubId()), now))
                        .sorted(Comparator.comparing(Table::stuck).reversed()
                                .thenComparing(Table::createdAt, Comparator.reverseOrder())).toList(),
                nights.findByOrderByEndedAtDesc(Limit.of(RECENT)).stream()
                        .map(n -> new PastNight(n.getId(), clubNames.get(n.getClubId()), n.getStartedAt(), n.getEndedAt(),
                                n.getRecord().getHands(),
                                n.getResults().stream().filter(r -> !r.bot()).map(NightResult::getName).toList()))
                        .toList(),
                allClubs.stream().map(this::club).sorted(Comparator.comparing(ClubLine::lastPlayedAt,
                        Comparator.nullsLast(Comparator.reverseOrder()))).toList());
    }

    private static Week week(List<Night> nights, List<OffsetDateTime> joined, Predicate<OffsetDateTime> in) {
        List<Night> played = nights.stream().filter(n -> in.test(n.getEndedAt())).toList();
        return new Week(played.size(), played.stream().mapToInt(n -> n.getRecord().getHands()).sum(),
                (int) played.stream().flatMap(n -> n.getResults().stream()).filter(r -> !r.bot())
                        .map(NightResult::getUsername).distinct().count(),
                (int) joined.stream().filter(in).count());
    }

    private static Table table(Game game, String clubName, OffsetDateTime now) {
        TablePreview seen = TablePreview.of(game, null);
        OffsetDateTime deadline = game.getCurrentPlayerActionDeadline();
        boolean stuck = game.handInProgress() && deadline != null && deadline.isBefore(now.minusMinutes(2));
        return new Table(seen.id(), seen.hostName(), clubName, game.isPublicTable(), game.handInProgress(), stuck,
                game.getNightRecord().getHands(), seen.smallBlindAmount(), seen.bigBlindAmount(), game.getCreatedAt(),
                seen.players());
    }

    private ClubLine club(Club club) {
        return new ClubLine(club.getId(), club.getName(), club.getMembers().size(), nights.countByClubId(club.getId()),
                nights.findByClubIdOrderByEndedAtDesc(club.getId(), Limit.of(1)).stream().findFirst()
                        .map(Night::getEndedAt).orElse(null));
    }
}
