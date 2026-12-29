package com.example.backend.service;

import com.example.backend.entity.Club;
import com.example.backend.entity.Game;
import com.example.backend.entity.GuestClaim;
import com.example.backend.entity.Night;
import com.example.backend.model.LedgerEntry;
import com.example.backend.model.Player;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.repository.ClubRepository;
import com.example.backend.repository.GameRepository;
import com.example.backend.repository.GuestClaimRepository;
import com.example.backend.repository.NightRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.scheduler.GameScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;


/** The real game services over an in-memory store that, like Mongo, hands out copies. */
abstract class TableHarness {

    protected final Map<String, Game> store = new HashMap<>();
    protected final List<Object> events = new ArrayList<>();
    protected final GameLocks locks = new GameLocks();
    protected GameRepository repo;
    protected UserRepository users;
    protected GameEventPublisher publisher;
    protected GameValidatorService validator;
    protected GameScheduler scheduler;
    protected BettingManager betting;
    protected GameActionService actions;
    protected GameLifecycleService lifecycle;
    protected GameHandService hands;
    protected final Map<String, Night> nightStore = new HashMap<>();
    protected final Map<String, Club> clubStore = new HashMap<>();
    protected final Map<String, GuestClaim> claimStore = new HashMap<>();
    protected NightRepository nights;
    protected ClubRepository clubs;
    protected GuestClaimRepository claims;
    protected NightService nightService;

    private static Game copyWithDeck(Game g) {
        Game copy = new Game(g);
        copy.setDeck(g.getDeck());
        return copy;
    }

    @BeforeEach
    void setUpTable() {
        repo = mock(GameRepository.class);
        when(repo.findById(anyString())).thenAnswer(i ->
                Optional.ofNullable(store.get(i.<String>getArgument(0))).map(TableHarness::copyWithDeck));
        when(repo.save(any(Game.class))).thenAnswer(i -> {
            Game g = i.getArgument(0);
            store.put(g.getId(), copyWithDeck(g));
            return g;
        });
        doAnswer(i -> store.remove(i.<Game>getArgument(0).getId())).when(repo).delete(any(Game.class));
        publisher = mock(GameEventPublisher.class);
        doAnswer(i -> events.add(i.getArgument(0))).when(publisher).publishEvent(any());

        scheduler = mock(GameScheduler.class);
        users = mock(UserRepository.class);
        validator = new GameValidatorService(repo, users);
        betting = new BettingManager(publisher, new HandEvaluator(), scheduler);
        actions = new GameActionService(repo, validator, betting, publisher, scheduler);
        setUpNights();
        lifecycle = new GameLifecycleService(users, repo, validator, publisher, actions, nightService);
        ReflectionTestUtils.setField(lifecycle, "buyIn", 10000L);
        hands = new GameHandService(repo, validator, betting, publisher, lifecycle, scheduler);
    }

    private void setUpNights() {
        nights = mock(NightRepository.class);
        when(nights.findById(anyString())).thenAnswer(i -> Optional.ofNullable(nightStore.get(i.<String>getArgument(0))));
        when(nights.existsById(anyString())).thenAnswer(i -> nightStore.containsKey(i.<String>getArgument(0)));
        when(nights.save(any(Night.class))).thenAnswer(i -> {
            nightStore.put(i.<Night>getArgument(0).getId(), i.getArgument(0));
            return i.getArgument(0);
        });
        when(nights.findByResultsUsernameOrderByEndedAtDesc(anyString(), any())).thenAnswer(i ->
                nightStore.values().stream().filter(n -> n.resultOf(i.getArgument(0)).isPresent()).toList());
        when(nights.findByClubIdAndEndedAtAfterOrderByEndedAtDesc(anyString(), any())).thenAnswer(i ->
                nightStore.values().stream().filter(n -> i.getArgument(0).equals(n.getClubId())
                                && n.getEndedAt().isAfter(i.getArgument(1)))
                        .sorted((a, b) -> b.getEndedAt().compareTo(a.getEndedAt())).toList());
        clubs = mock(ClubRepository.class);
        when(clubs.findById(anyString())).thenAnswer(i -> Optional.ofNullable(clubStore.get(i.<String>getArgument(0))));
        when(clubs.existsById(anyString())).thenAnswer(i -> clubStore.containsKey(i.<String>getArgument(0)));
        when(clubs.save(any(Club.class))).thenAnswer(i -> {
            clubStore.put(i.<Club>getArgument(0).getId(), i.getArgument(0));
            return i.getArgument(0);
        });
        when(clubs.findByMembersUsername(anyString())).thenAnswer(i -> clubStore.values().stream()
                .filter(c -> c.member(i.getArgument(0)).isPresent()).toList());
        when(clubs.findByJoinCode(anyString())).thenAnswer(i -> clubStore.values().stream()
                .filter(c -> c.getJoinCode().equals(i.getArgument(0))).findFirst());
        doAnswer(i -> clubStore.remove(i.<String>getArgument(0))).when(clubs).deleteById(anyString());
        claims = mock(GuestClaimRepository.class);
        when(claims.findById(anyString())).thenAnswer(i -> Optional.ofNullable(claimStore.get(i.<String>getArgument(0))));
        when(claims.insert(any(GuestClaim.class))).thenAnswer(i -> {
            GuestClaim claim = i.getArgument(0);
            if (claimStore.putIfAbsent(claim.getGuestUsername(), claim) != null) {
                throw new org.springframework.dao.DuplicateKeyException("claimed");
            }
            return claim;
        });
        nightService = new NightService(nights, clubs, claims, users);
    }

    /** Everyone folds to the big blind. */
    protected void playAHand(String id) {
        hands.startNewHand(id);
        while (game(id).getStatus() != Game.GameStatus.WAITING) {
            actions.fold(id, current(id).getId());
        }
    }

    /** A 50/100 table; the first seat gets the button on the next hand. */
    protected String table(long... chips) {
        Game g = new Game(50, 100);
        for (int i = 0; i < chips.length; i++) {
            g.seat(new Player("p" + i, "p" + i, chips[i]), chips[i]);
        }
        g.setHostUsername("p0");
        g.setDealerPosition(chips.length - 1);
        store.put(g.getId(), g);
        return g.getId();
    }

    protected Game game(String id) {
        return store.get(id);
    }

    protected Player current(String id) {
        return game(id).getPlayers().get(game(id).getCurrentPlayerIndex());
    }

    protected void bet(String id, long amount) {
        actions.placeBet(id, current(id).getId(), amount);
    }

    protected void check(String id) {
        actions.check(id, current(id).getId());
    }

    protected Player seat(String id, String username) {
        return game(id).getPlayerByUsername(username);
    }

    /** Chips on the table, in the pot and taken away by people who left. */
    protected long allChips(String id) {
        Game g = game(id);
        return g.getPot() + g.getPlayers().stream().mapToLong(Player::getChips).sum()
                + g.getLedger().entrySet().stream().filter(e -> !g.hasPlayer(e.getKey()))
                        .mapToLong(e -> e.getValue().getChips()).sum();
    }

    protected long allBuyIns(String id) {
        return game(id).getLedger().values().stream().mapToLong(LedgerEntry::getBuyIns).sum();
    }

}
