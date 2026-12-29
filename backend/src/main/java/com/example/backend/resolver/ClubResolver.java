package com.example.backend.resolver;

import com.example.backend.entity.Club;
import com.example.backend.entity.Night;
import com.example.backend.model.HandResult;
import com.example.backend.model.LeaderboardRow;
import com.example.backend.model.TablePreview;
import com.example.backend.security.AuthRateLimiter;
import com.example.backend.security.ClientIp;
import com.example.backend.security.CurrentUser;
import com.example.backend.service.ClubService;
import com.example.backend.service.NightService;
import lombok.RequiredArgsConstructor;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.time.OffsetDateTime;
import java.util.List;

/** Clubs and finished nights. Answers never carry usernames: they contain the Google account number. */
@Controller
@RequiredArgsConstructor
public class ClubResolver {

    private final ClubService clubs;
    private final NightService nights;
    private final AuthRateLimiter rateLimiter;

    public record ClubPreview(String id, String name, int memberCount, boolean isMember) {
    }

    public record MemberView(String id, String name, String avatar, boolean isOwner, boolean isYou,
            OffsetDateTime joinedAt) {
    }

    public record ClubView(String id, String name, String joinCode, boolean isOwner, List<MemberView> members,
            List<TablePreview> liveTables) {
    }

    public record ResultView(String name, String avatar, boolean isBot, boolean isYou, long buyIns, long chips,
            long net, int handsPlayed, int handsWon) {
    }

    public record NightView(String id, String clubId, OffsetDateTime startedAt, OffsetDateTime endedAt, int hands,
            long smallBlindAmount, long bigBlindAmount, long biggestPot, String biggestPotBy, HandResult bestHand,
            String bestHandBy, boolean canSaveAsClub, List<ResultView> results) {
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public List<ClubView> myClubs() {
        String me = CurrentUser.username();
        return clubs.mine(me).stream().map(c -> view(c, me)).toList();
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public ClubView club(@Argument String id) {
        String me = CurrentUser.username();
        return view(clubs.get(me, id), me);
    }

    /** Needs no sign-in: this is what a club link shows. */
    @QueryMapping
    public ClubPreview clubByCode(@Argument String code) {
        limitGuessing();
        Club club = clubs.byCode(code);
        String me = CurrentUser.username();
        return new ClubPreview(club.getId(), club.getName(), club.getMembers().size(),
                me != null && club.member(me).isPresent());
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public List<NightView> clubNights(@Argument String clubId) {
        String me = CurrentUser.username();
        return clubs.nights(me, clubId).stream().map(n -> view(n, me)).toList();
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public List<LeaderboardRow> leaderboard(@Argument String clubId, @Argument Integer days) {
        return clubs.leaderboard(CurrentUser.username(), clubId, days);
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public NightView night(@Argument String id) {
        String me = CurrentUser.username();
        return view(nights.visible(id, me), me);
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public List<NightView> myNights() {
        String me = CurrentUser.username();
        return nights.recent(me).stream().map(n -> view(n, me)).toList();
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public ClubView createClub(@Argument String name) {
        String me = CurrentUser.username();
        return view(clubs.create(me, name), me);
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public ClubView saveNightAsClub(@Argument String nightId, @Argument String name) {
        String me = CurrentUser.username();
        return view(clubs.createFromNight(me, nightId, name), me);
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public ClubView joinClub(@Argument String code) {
        limitGuessing();
        String me = CurrentUser.username();
        return view(clubs.join(me, code), me);
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean leaveClub(@Argument String clubId) {
        clubs.leave(CurrentUser.username(), clubId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean renameClub(@Argument String clubId, @Argument String name) {
        clubs.rename(CurrentUser.username(), clubId, name);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean replaceClubCode(@Argument String clubId) {
        clubs.replaceCode(CurrentUser.username(), clubId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean removeClubMember(@Argument String clubId, @Argument String memberId) {
        clubs.removeMember(CurrentUser.username(), clubId, memberId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean handOverClub(@Argument String clubId, @Argument String memberId) {
        clubs.handOver(CurrentUser.username(), clubId, memberId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean deleteClub(@Argument String clubId) {
        clubs.delete(CurrentUser.username(), clubId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public TablePreview playAgain(@Argument String nightId) {
        String me = CurrentUser.username();
        return TablePreview.of(clubs.playAgain(me, CurrentUser.displayName(), nightId), me);
    }

    private void limitGuessing() {
        String ip = ClientIp.current();
        rateLimiter.check(ip == null ? null : "club:" + ip);
    }

    private ClubView view(Club club, String me) {
        return new ClubView(club.getId(), club.getName(), club.getJoinCode(), me.equals(club.getOwnerUsername()),
                club.getMembers().stream().map(m -> new MemberView(m.getId(), m.getName(), m.getAvatar(),
                        m.getUsername().equals(club.getOwnerUsername()), m.getUsername().equals(me),
                        m.getJoinedAt())).toList(),
                clubs.liveTables(club.getId()).stream().map(g -> TablePreview.of(g, me)).toList());
    }

    private NightView view(Night n, String me) {
        var r = n.getRecord();
        return new NightView(n.getId(), clubs.isMember(me, n.getClubId()) ? n.getClubId() : null, n.getStartedAt(), n.getEndedAt(), r.getHands(),
                n.getSmallBlindAmount(), n.getBigBlindAmount(), r.getBiggestPot(), r.getBiggestPotBy(),
                r.getBestHand(), r.getBestHandBy(), clubs.canSaveAsClub(n, me),
                n.getResults().stream().map(p -> new ResultView(p.getName(), p.getAvatar(), p.bot(),
                        p.getUsername().equals(me), p.getBuyIns(), p.getChips(), p.net(), p.getHandsPlayed(),
                        p.getHandsWon())).toList());
    }
}
