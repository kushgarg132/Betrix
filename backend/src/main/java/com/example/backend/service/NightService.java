package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.GuestClaim;
import com.example.backend.entity.Night;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.model.NightRecord;
import com.example.backend.model.NightResult;
import com.example.backend.model.Player;
import com.example.backend.repository.ClubRepository;
import com.example.backend.repository.GuestClaimRepository;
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
import java.util.List;

/** Turns a table that closes into a night with results, and shows it to the people it belongs to. */
@Service
@RequiredArgsConstructor
public class NightService {

    private static final int RECENT = 10;

    private final NightRepository nights;
    private final ClubRepository clubs;
    private final GuestClaimRepository claims;
    private final UserRepository users;

    /** Returns whether there is a recap to show. Recording the same game twice changes nothing. */
    public boolean record(Game game) {
        if (game.getNightRecord().getHands() == 0) {
            return false;
        }
        if (nights.existsById(game.getId())) {
            return true;
        }
        Night night = new Night();
        night.setId(game.getId());
        night.setHostUsername(game.getHostUsername());
        night.setStartedAt(game.getCreatedAt());
        night.setEndedAt(OffsetDateTime.now(ZoneOffset.UTC));
        night.setSmallBlindAmount(game.getSmallBlindAmount());
        night.setBigBlindAmount(game.getBigBlindAmount());
        night.setRecord(new NightRecord(game.getNightRecord()));

        // Closed in the middle of a hand: the pot goes to whoever is still in it, so nothing is lost
        List<Player> stillIn = game.getPot() == 0 ? List.of()
                : game.getPlayers().stream().filter(p -> p.isActive() && !p.isHasFolded()).toList();
        game.getLedger().forEach((username, entry) -> {
            Player seated = game.getPlayerByUsername(username);
            long chips = seated == null ? entry.getChips() : seated.getChips();
            int share = seated == null ? -1 : stillIn.indexOf(seated);
            if (share >= 0) {
                chips += game.getPot() / stillIn.size() + (share < game.getPot() % stillIn.size() ? 1 : 0);
            }
            if (entry.getHandsPlayed() > 0 || chips != entry.getBuyIns()) {
                night.getResults().add(new NightResult(username, entry.getName(), entry.getAvatar(),
                        entry.getBuyIns(), chips, entry.getHandsPlayed(), entry.getHandsWon()));
            }
        });
        // Guests who signed in earlier: their results belong to the account
        List<Runnable> profiles = new ArrayList<>();
        List.copyOf(night.getResults()).stream().filter(r -> PlayerIdentity.isGuest(r.getUsername()))
                .forEach(r -> claims.findById(r.getUsername()).map(GuestClaim::getUsername).ifPresent(account -> {
                    int played = r.getHandsPlayed();
                    int won = r.getHandsWon();
                    long net = r.net();
                    night.renamePlayer(r.getUsername(), account);
                    profiles.add(() -> users.findByUsername(account).ifPresent(user -> {
                        user.addResults(played, won, net);
                        users.save(user);
                    }));
                }));
        night.sortResults();
        if (night.people() >= 2) {
            night.setClubId(game.getClubId());
        }
        nights.save(night);
        profiles.forEach(Runnable::run);
        return true;
    }

    /** For the people who played, and for the members of its club. */
    public Night visible(String nightId, String username) {
        Night night = nights.findById(nightId)
                .orElseThrow(() -> new GameNotFoundException("This night has no recap"));
        boolean played = username != null && night.resultOf(username).isPresent();
        if (!played && (username == null || night.getClubId() == null || clubs.findById(night.getClubId())
                .filter(c -> c.member(username).isPresent()).isEmpty())) {
            throw new AccessDeniedException("Not your night");
        }
        return night;
    }

    public List<Night> recent(String username) {
        return nights.findByResultsUsernameOrderByEndedAtDesc(username, Limit.of(RECENT));
    }
}
