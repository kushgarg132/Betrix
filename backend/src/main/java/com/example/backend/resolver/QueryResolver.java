package com.example.backend.resolver;

import com.example.backend.entity.Game;
import com.example.backend.entity.GameEvent;
import com.example.backend.entity.User;
import com.example.backend.repository.GameEventRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.CurrentUser;
import com.example.backend.security.GuestProfile;
import com.example.backend.service.GameReplayService;
import com.example.backend.service.GameService;
import com.example.backend.service.GameValidatorService;
import lombok.RequiredArgsConstructor;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;

import java.util.List;

@Controller
@RequiredArgsConstructor
public class QueryResolver {

    private final GameService gameService;
    private final UserRepository userRepository;
    private final GameEventRepository gameEventRepository;
    private final GameReplayService gameReplayService;
    private final GameValidatorService gameValidatorService;

    @QueryMapping
    public User me() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        
        String username = auth.getName();
        
        // Check if it's a guest user
        if (com.example.backend.security.PlayerIdentity.isGuest(username)) {
            User guest = new User();
            guest.setId(username); // Use username as ID for guests
            guest.setUsername(username);
            GuestProfile profile = GuestProfile.current();
            guest.setName(profile != null ? profile.name() : "Guest");
            guest.setAvatarUrl(profile != null ? profile.avatar() : null);
            guest.setBalance(1000); // Same starting balance as registered users
            guest.setRoles(java.util.List.of("GUEST")); // Ensure roles is not null
            return guest;
        }
        
        return userRepository.findByUsername(username).orElse(null);
    }

    /** Open tables, plus the caller's own private ones. */
    @QueryMapping
    public List<Game> games() {
        String username = CurrentUser.username();
        return gameService.getAllGames().stream()
                .filter(g -> g.isPublicTable() || (username != null && g.hasPlayer(username))).toList();
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public Game game(@Argument String id) {
        gameValidatorService.requireViewer(gameValidatorService.validateGameExists(id), CurrentUser.username());
        return gameService.getGameForPlayer(id, null);
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public Game gameForPlayer(@Argument String gameId) {
        Game game = gameValidatorService.validateGameExists(gameId);
        String playerId = gameValidatorService.requireOwnPlayer(game, CurrentUser.username()).getId();
        return gameService.getGameForPlayer(gameId, playerId);
    }

    @QueryMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<GameEvent> gameEvents(@Argument String gameId) {
        return gameEventRepository.findByGameIdOrderByTimestampAsc(gameId);
    }

    @QueryMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<GameEvent> gameEventsByType(@Argument String gameId, @Argument String eventType) {
        return gameEventRepository.findByGameIdAndEventTypeOrderByTimestampAsc(gameId, eventType);
    }

    @QueryMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Game replayGame(@Argument String gameId) {
        return gameReplayService.replayGame(gameId);
    }

    @QueryMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Game replayGameUntilEvent(@Argument String gameId, @Argument String eventId) {
        return gameReplayService.replayGameUntilEvent(gameId, eventId);
    }
}
