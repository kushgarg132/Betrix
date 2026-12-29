package com.example.backend.resolver;

import com.example.backend.entity.Game;
import com.example.backend.exception.GameNotFoundException;
import com.example.backend.model.AutoAction;
import com.example.backend.model.AutoOptions;
import com.example.backend.model.TablePreview;
import com.example.backend.repository.GameRepository;
import com.example.backend.security.AuthRateLimiter;
import com.example.backend.security.ClientIp;
import com.example.backend.security.CurrentUser;
import com.example.backend.service.AutoPlayService;
import com.example.backend.service.GameHostService;
import com.example.backend.service.GameService;
import com.example.backend.service.GameValidatorService;
import lombok.RequiredArgsConstructor;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.util.Locale;

/** Finding a private table, running it as its host, and a player's own options at it. */
@Controller
@RequiredArgsConstructor
public class TableResolver {

    private final GameRepository gameRepository;
    private final GameValidatorService validator;
    private final GameHostService host;
    private final GameService gameService;
    private final AutoPlayService autoPlay;
    private final AuthRateLimiter rateLimiter;

    /** Needs no sign-in: this is what an invite link shows. Limited per address, so codes cannot be guessed. */
    @QueryMapping
    public TablePreview tableByCode(@Argument String code) {
        String ip = ClientIp.current();
        rateLimiter.check(ip == null ? null : "code:" + ip);
        Game game = gameRepository.findByCode(code.strip().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new GameNotFoundException("No table has this code. It may have closed."));
        String username = CurrentUser.username();
        return new TablePreview(game.getId(), game.getCode(), game.getHostName(), game.getSmallBlindAmount(),
                game.getBigBlindAmount(), game.getPlayerCount(), game.getMaxPlayers(),
                username != null && game.hasPlayer(username),
                game.getPlayers().stream()
                        .map(p -> new TablePreview.Guest(p.getName(), p.getAvatar(), p.isBot())).toList());
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean startHand(@Argument String gameId) {
        host.start(gameId, CurrentUser.username());
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean setPaused(@Argument String gameId, @Argument boolean paused) {
        host.setPaused(gameId, CurrentUser.username(), paused);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean setBlinds(@Argument String gameId, @Argument int smallBlindAmount, @Argument int bigBlindAmount) {
        host.setBlinds(gameId, CurrentUser.username(), smallBlindAmount, bigBlindAmount);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean setPublicTable(@Argument String gameId, @Argument boolean publicTable) {
        host.setPublic(gameId, CurrentUser.username(), publicTable);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean removePlayer(@Argument String gameId, @Argument String playerId) {
        host.removePlayer(gameId, CurrentUser.username(), playerId);
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean endNight(@Argument String gameId) {
        host.endNight(gameId, CurrentUser.username());
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean rebuy(@Argument String gameId) {
        Game game = validator.validateGameExists(gameId);
        gameService.rebuy(gameId, validator.requireOwnPlayer(game, CurrentUser.username()).getId());
        return true;
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean setAutoOptions(@Argument String gameId, @Argument AutoAction action, @Argument Integer callAmount,
            @Argument Boolean autoRebuy) {
        autoPlay.set(gameId, CurrentUser.username(),
                new AutoOptions(action, callAmount == null ? 0 : callAmount, autoRebuy));
        return true;
    }
}
