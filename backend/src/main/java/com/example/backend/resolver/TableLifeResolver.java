package com.example.backend.resolver;

import com.example.backend.entity.Hand;
import com.example.backend.model.Card;
import com.example.backend.model.GameUpdate;
import com.example.backend.model.HandAction;
import com.example.backend.model.HandPlayer;
import com.example.backend.model.HandResult;
import com.example.backend.model.Player;
import com.example.backend.model.Reaction;
import com.example.backend.security.CurrentUser;
import com.example.backend.service.GameNotificationService;
import com.example.backend.service.GameValidatorService;
import com.example.backend.service.HandHistoryService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.graphql.data.method.annotation.Argument;
import org.springframework.graphql.data.method.annotation.MutationMapping;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/** What happens around the cards: looking back at hands, showing a winning hand, reacting. */
@Controller
public class TableLifeResolver {

    private static final long REACTION_EVERY_MS = 2_000;

    private final HandHistoryService history;
    private final GameValidatorService validator;
    private final GameNotificationService notifications;
    private final LongSupplier clock;
    private final Map<String, Long> lastReaction = new ConcurrentHashMap<>(); // by player id

    @Autowired
    public TableLifeResolver(HandHistoryService history, GameValidatorService validator,
            GameNotificationService notifications) {
        this(history, validator, notifications, System::currentTimeMillis);
    }

    TableLifeResolver(HandHistoryService history, GameValidatorService validator,
            GameNotificationService notifications, LongSupplier clock) {
        this.history = history;
        this.validator = validator;
        this.notifications = notifications;
        this.clock = clock;
    }

    public record HandView(int number, OffsetDateTime endedAt, List<Card> board, long pot, List<HandPlayerView> players,
            List<HandAction> actions) {
    }

    /** cards is empty when the reader may not see them. */
    public record HandPlayerView(String name, String avatar, boolean isYou, List<Card> cards, boolean shown,
            boolean folded, long won, HandResult.HandRank rank) {
    }

    @QueryMapping
    @PreAuthorize("isAuthenticated()")
    public List<HandView> hands(@Argument String gameId, @Argument Integer before) {
        String me = CurrentUser.username();
        return history.page(gameId, me, before).stream().map(h -> view(h, me)).toList();
    }

    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean showCards(@Argument String gameId) {
        history.showCards(gameId, CurrentUser.username());
        return true;
    }

    /** False when it came too soon after the last one: not an error, the table just does not hear it. */
    @MutationMapping
    @PreAuthorize("isAuthenticated()")
    public boolean react(@Argument String gameId, @Argument Reaction reaction) {
        Player player = validator.requireOwnPlayer(validator.validateGameExists(gameId), CurrentUser.username());
        long now = clock.getAsLong();
        lastReaction.values().removeIf(at -> now - at >= REACTION_EVERY_MS);
        if (lastReaction.putIfAbsent(player.getId(), now) != null) {
            return false;
        }
        notifications.notifyGameUpdate(GameUpdate.builder().gameId(gameId).type(GameUpdate.GameUpdateType.REACTION)
                .payload(Map.of("playerId", player.getId(), "reaction", reaction)).build());
        return true;
    }

    private static HandView view(Hand hand, String me) {
        return new HandView(hand.getNumber(), hand.getEndedAt(), hand.getBoard(), hand.getPot(),
                hand.getPlayers().stream().map(p -> view(p, me)).toList(), hand.getActions());
    }

    private static HandPlayerView view(HandPlayer p, String me) {
        boolean you = p.getUsername().equals(me);
        return new HandPlayerView(p.getName(), p.getAvatar(), you, you || p.isShown() ? p.getCards() : List.of(),
                p.isShown(), p.isFolded(), p.getWon(), p.getRank());
    }
}
