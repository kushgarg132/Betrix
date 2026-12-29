package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.entity.GuestClaim;
import com.example.backend.entity.Night;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.GuestClaimRepository;
import com.example.backend.repository.NightRepository;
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
                if (game.renamePlayer(guest, username)) {
                    games.save(game);
                }
            }));
        }
        for (Night listed : nights.findByResultsUsernameOrderByEndedAtDesc(guest, Limit.unlimited())) {
            locks.run(ClubService.nightLock(listed.getId()), () -> nights.findById(listed.getId()).ifPresent(night -> {
                night.renamePlayer(guest, username);
                nights.save(night);
            }));
        }
        handHistory.renamePlayer(guest, username);
    }
}
