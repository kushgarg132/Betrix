package com.example.backend.service;

import com.example.backend.entity.Club;
import com.example.backend.entity.Game;
import com.example.backend.entity.Night;
import com.example.backend.entity.User;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.exception.GameStateException;
import com.example.backend.model.BlindPayload;
import com.example.backend.model.ClubMember;
import com.example.backend.model.LeaderboardRow;
import com.example.backend.model.NightResult;
import com.example.backend.repository.ClubRepository;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.NightRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.PlayerIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

/** Clubs: who belongs, what they have played, and the next game. Every method checks the caller. */
@Service
@RequiredArgsConstructor
public class ClubService {

    static final int MAX_MEMBERS = 50;
    static final int MAX_CLUBS = 10;
    private static final int NIGHTS_SHOWN = 50;

    private final ClubRepository clubs;
    private final NightRepository nights;
    private final NightService nightService;
    private final UserRepository users;
    private final GameRepository games;
    private final GameService gameService;
    private final GameLocks locks;

    static String nightLock(String nightId) {
        return "night:" + nightId;
    }

    public Club create(String caller, String name) {
        ClubMember owner = newMember(caller);
        requireRoomForAnotherClub(caller);
        Club club = new Club();
        club.setId(UUID.randomUUID().toString());
        club.setName(tidyName(name));
        club.setJoinCode(newCode());
        club.setOwnerUsername(caller);
        club.getMembers().add(owner);
        return clubs.save(club);
    }

    /** "Save this group as a club": tonight becomes its first night, everyone signed in becomes a member. */
    public Club createFromNight(String caller, String nightId, String name) {
        return locks.run(nightLock(nightId), () -> {
            Night night = nightService.visible(nightId, caller);
            if (!canSaveAsClub(night, caller)) {
                throw new GameStateException("Only the host can save this group, once");
            }
            Club club = create(caller, name);
            night.getResults().stream().map(NightResult::getUsername)
                    .filter(u -> !u.equals(caller) && !PlayerIdentity.isTransient(u))
                    .filter(u -> clubs.findByMembersUsername(u).size() < MAX_CLUBS)
                    .forEach(u -> club.getMembers().add(newMember(u)));
            clubs.save(club);
            night.setClubId(club.getId());
            nights.save(night);
            return club;
        });
    }

    public boolean canSaveAsClub(Night night, String caller) {
        return night.getClubId() == null && night.people() >= 2 && caller != null
                && caller.equals(night.getHostUsername()) && !PlayerIdentity.isTransient(caller);
    }

    public boolean isMember(String username, String clubId) {
        return username != null && clubId != null
                && clubs.findById(clubId).filter(c -> c.member(username).isPresent()).isPresent();
    }

    public Club byCode(String code) {
        return clubs.findByJoinCode(code.strip().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new GameNotFoundException("This club link no longer works. Ask for a new one."));
    }

    public Club join(String caller, String code) {
        ClubMember member = newMember(caller);
        String id = byCode(code).getId();
        return locks.run(lock(id), () -> {
            Club club = byCode(code); // again under the lock: the link may just have been replaced
            if (club.member(caller).isPresent()) {
                return club;
            }
            if (club.getMembers().size() >= MAX_MEMBERS) {
                throw new GameStateException("This club is full");
            }
            requireRoomForAnotherClub(caller);
            club.getMembers().add(member);
            return clubs.save(club);
        });
    }

    public List<Club> mine(String caller) {
        return clubs.findByMembersUsername(caller);
    }

    public Club get(String caller, String clubId) {
        return clubs.findById(clubId).filter(c -> caller != null && c.member(caller).isPresent())
                .orElseThrow(() -> new AccessDeniedException("Not a member of this club"));
    }

    public void leave(String caller, String clubId) {
        locks.run(lock(clubId), () -> {
            Club club = get(caller, clubId);
            if (caller.equals(club.getOwnerUsername())) {
                throw new GameStateException("Hand the club over first, or delete it");
            }
            club.getMembers().removeIf(m -> m.getUsername().equals(caller));
            clubs.save(club);
        });
    }

    public void rename(String caller, String clubId, String name) {
        String tidy = tidyName(name);
        asOwner(caller, clubId, club -> club.setName(tidy));
    }

    public void replaceCode(String caller, String clubId) {
        asOwner(caller, clubId, club -> club.setJoinCode(newCode()));
    }

    /** The link changes too, or they could walk straight back in. */
    public void removeMember(String caller, String clubId, String memberId) {
        asOwner(caller, clubId, club -> {
            ClubMember target = memberById(club, memberId);
            if (target.getUsername().equals(caller)) {
                throw new GameStateException("Hand the club over first, or delete it");
            }
            club.getMembers().remove(target);
            club.setJoinCode(newCode());
        });
    }

    public void handOver(String caller, String clubId, String memberId) {
        asOwner(caller, clubId, club -> club.setOwnerUsername(memberById(club, memberId).getUsername()));
    }

    /** The nights stay for the people who played them. */
    public void delete(String caller, String clubId) {
        locks.run(lock(clubId), () -> {
            requireOwner(caller, get(caller, clubId));
            clubs.deleteById(clubId);
        });
    }

    public List<Game> liveTables(String clubId) {
        return games.findByClubId(clubId);
    }

    public List<Night> nights(String caller, String clubId) {
        get(caller, clubId);
        return nights.findByClubIdOrderByEndedAtDesc(clubId, Limit.of(NIGHTS_SHOWN));
    }

    /**
     * Best total first, over the last {@code days} days or all time. Bots and guests are left out.
     * ponytail: reads every night of the club; keep running totals if a club ever has thousands.
     */
    public List<LeaderboardRow> leaderboard(String caller, String clubId, Integer days) {
        Club club = get(caller, clubId);
        OffsetDateTime since = days == null ? OffsetDateTime.of(2000, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC)
                : OffsetDateTime.now(ZoneOffset.UTC).minusDays(Math.clamp(days, 1, 3650));
        Map<String, List<NightResult>> byPerson = new LinkedHashMap<>(); // newest night first
        nights.findByClubIdAndEndedAtAfterOrderByEndedAtDesc(clubId, since).stream()
                .flatMap(n -> n.getResults().stream())
                .filter(r -> !PlayerIdentity.isTransient(r.getUsername()))
                .forEach(r -> byPerson.computeIfAbsent(r.getUsername(), u -> new ArrayList<>()).add(r));
        return byPerson.entrySet().stream().map(e -> {
            NightResult latest = e.getValue().get(0);
            ClubMember member = club.member(e.getKey()).orElse(null);
            return new LeaderboardRow(member != null ? member.getName() : latest.getName(),
                    member != null ? member.getAvatar() : latest.getAvatar(), e.getKey().equals(caller),
                    e.getValue().size(), e.getValue().stream().mapToLong(NightResult::net).sum(),
                    e.getValue().stream().mapToLong(NightResult::net).max().orElse(0));
        }).sorted(Comparator.comparingLong(LeaderboardRow::net).reversed()).toList();
    }

    /** The same stakes and club again. The first tap opens the table, everyone after joins that one. */
    public Game playAgain(String caller, String callerName, String nightId) {
        return locks.run(nightLock(nightId), () -> {
            Night night = nightService.visible(nightId, caller);
            if (night.getNextGameId() != null) {
                Game open = games.findById(night.getNextGameId()).orElse(null);
                if (open != null) {
                    return open;
                }
            }
            BlindPayload blinds = new BlindPayload();
            blinds.setSmallBlindAmount((int) night.getSmallBlindAmount());
            blinds.setBigBlindAmount((int) night.getBigBlindAmount());
            String clubId = night.getClubId() != null && clubs.existsById(night.getClubId()) ? night.getClubId() : null;
            Game next = gameService.createGame(blinds, caller, callerName, false, clubId);
            night.setNextGameId(next.getId());
            nights.save(night);
            return next;
        });
    }

    private static String lock(String clubId) {
        return "club:" + clubId;
    }

    private static String newCode() {
        return GameLifecycleService.newCode(8);
    }

    private void asOwner(String caller, String clubId, Consumer<Club> edit) {
        locks.run(lock(clubId), () -> {
            Club club = get(caller, clubId);
            requireOwner(caller, club);
            edit.accept(club);
            clubs.save(club);
        });
    }

    private static void requireOwner(String caller, Club club) {
        if (!caller.equals(club.getOwnerUsername())) {
            throw new AccessDeniedException("Only the owner can do this");
        }
    }

    private static ClubMember memberById(Club club, String memberId) {
        return club.getMembers().stream().filter(m -> m.getId().equals(memberId)).findFirst()
                .orElseThrow(() -> new GameNotFoundException("They are no longer in this club"));
    }

    private void requireRoomForAnotherClub(String username) {
        if (clubs.findByMembersUsername(username).size() >= MAX_CLUBS) {
            throw new GameStateException("You can be in " + MAX_CLUBS + " clubs at most");
        }
    }

    private ClubMember newMember(String username) {
        if (username == null || PlayerIdentity.isTransient(username)) {
            throw new GameStateException("Sign in with Google to use clubs");
        }
        User user = users.findByUsername(username)
                .orElseThrow(() -> new GameStateException("Sign in with Google to use clubs"));
        return new ClubMember(UUID.randomUUID().toString(), username, user.getName(), user.getAvatarUrl(),
                OffsetDateTime.now(ZoneOffset.UTC));
    }

    private static String tidyName(String name) {
        String tidy = name == null ? "" : name.replaceAll("\\p{C}", " ").replaceAll("\\s+", " ").strip();
        if (tidy.length() < 2 || tidy.length() > 30) {
            throw new IllegalArgumentException("A club name must be 2 to 30 characters");
        }
        return tidy;
    }
}
