package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.GuestClaim;
import com.example.backend.entity.Night;
import com.example.backend.model.LedgerEntry;
import com.example.backend.model.NightResult;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.GuestClaimRepository;
import com.example.backend.repository.NightRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.JwtTokenProvider;
import com.example.backend.security.PlayerIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/** "Keep my results": what someone did as a guest moves to the account they sign in with. */
@Service
@RequiredArgsConstructor
public class GuestClaimService {

    private final GuestClaimRepository claims;
    private final NightRepository nights;
    private final GameRepository games;
    private final JwtTokenProvider tokens;
    private final GameLocks locks;
    private final HandHistoryService handHistory;
    private final UserRepository users;

    /** The guest token proves who the guest was. A guest belongs to the first account that claims it. */
    public void claim(String guestToken, String username) {
        if (guestToken == null || !tokens.validateToken(guestToken)) {
            return;
        }
        String guest = tokens.getUsernameFromToken(guestToken);
        if (!PlayerIdentity.isGuest(guest)) {
            return;
        }
        try {
            claims.insert(new GuestClaim(guest, username));
        } catch (DuplicateKeyException e) {
            if (claims.findById(guest).filter(c -> c.getUsername().equals(username)).isEmpty()) {
                return;
            }
        }
        // Tables first: one that closes from here on finds the claim above
        for (Game listed : games.findAll()) {
            locks.run(listed.getId(), () -> games.findById(listed.getId()).ifPresent(game -> {
                LedgerEntry before = game.getLedger().get(guest);
                Player seated = game.getPlayerByUsername(guest);
                if (!game.renamePlayer(guest, username)) {
                    return;
                }
                games.save(game);
                if (before != null && !game.getLedger().containsKey(guest)) {
                    // The hand being played counts for the account when it ends, so its bets are not lost yet
                    long chips = seated == null ? before.getChips()
                            : seated.getChips() + (game.handInProgress() ? seated.getCurrentBet() : 0);
                    addToProfile(username, before.getHandsPlayed(), before.getHandsWon(), chips - before.getBuyIns());
                }
            }));
        }
        for (Night listed : nights.findByResultsUsernameOrderByEndedAtDesc(guest, Limit.unlimited())) {
            locks.run(ClubService.nightLock(listed.getId()), () -> nights.findById(listed.getId()).ifPresent(night -> {
                NightResult result = night.resultOf(guest).map(NightResult::new).orElse(null);
                night.renamePlayer(guest, username);
                nights.save(night);
                if (result != null) {
                    addToProfile(username, result.getHandsPlayed(), result.getHandsWon(), result.net());
                }
            }));
        }
        handHistory.renamePlayer(guest, username);
    }

    /** A guest has no profile, so nothing has counted these hands for the account yet. */
    private void addToProfile(String username, int played, int won, long net) {
        users.findByUsername(username).ifPresent(user -> {
            user.addResults(played, won, net);
            users.save(user);
        });
    }
}
