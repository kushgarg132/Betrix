package com.example.backend.service;

import java.util.concurrent.ThreadLocalRandom;
import java.util.Collections;
import java.util.ArrayList;
import com.example.backend.model.HandResult;
import com.example.backend.model.Card;
import com.example.backend.entity.Game;
import com.example.backend.model.Player;
import com.example.backend.repository.GameRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class BotActionService {
    private static final Logger logger = LoggerFactory.getLogger(BotActionService.class);

    private static final String GEMINI_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent";

    private static final int SIMULATIONS = 200;

    private final HandEvaluator handEvaluator = new HandEvaluator();
    private final GameService gameService;
    private final GameRepository gameRepository;
    private final RestClient geminiClient;
    private final String apiKey;
    private final boolean geminiEnabled;
    private final String model;
    private final String hardModel;
    private final CallBudget budget;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public BotActionService(GameService gameService, GameRepository gameRepository, RestClient geminiRestClient,
            @Value("${gemini.api.key:}") String apiKey,
            @Value("${gemini.enabled:true}") boolean geminiEnabled,
            @Value("${gemini.model:gemini-2.5-flash}") String model,
            @Value("${gemini.model-hard:gemini-2.5-pro}") String hardModel,
            @Value("${gemini.max-calls-per-minute:30}") int maxCallsPerMinute) {
        this.gameService = gameService;
        this.gameRepository = gameRepository;
        this.geminiClient = geminiRestClient;
        this.apiKey = apiKey;
        this.geminiEnabled = geminiEnabled;
        this.model = model;
        this.hardModel = hardModel;
        this.budget = new CallBudget(maxCallsPerMinute);
    }

    public void takeTurn(String gameId, String botPlayerId) {
        try {
            // Re-fetch latest game state before acting
            Game game = gameRepository.findById(gameId).orElse(null);
            if (game == null || game.getStatus() == Game.GameStatus.WAITING
                    || game.getStatus() == Game.GameStatus.FINISHED) {
                return;
            }

            Player bot = game.getPlayers().stream()
                    .filter(p -> p.getId().equals(botPlayerId))
                    .findFirst().orElse(null);

            if (bot == null || !game.isPlayersTurn(botPlayerId)) {
                return;
            }

            String difficulty = bot.getBotDifficulty() != null ? bot.getBotDifficulty() : "MEDIUM";
            String modelId = "HARD".equals(difficulty) ? hardModel : model;

            GeminiAction action = callGemini(modelId, buildSystemPrompt(difficulty), buildGameStatePrompt(game, bot));
            if (action == null) {
                action = localAction(game, bot, difficulty);
            }
            executeAction(gameId, game, bot, action);
        } catch (Exception e) {
            logger.error("Bot turn error for player {} in game {}: {}", botPlayerId, gameId, e.getMessage());
            try {
                gameService.fold(gameId, botPlayerId);
            } catch (Exception ignored) {}
        }
    }

    private String buildSystemPrompt(String difficulty) {
        String persona = switch (difficulty) {
            case "EASY"   -> "You play conservatively. Fold weak hands (nothing paired), call with pairs, raise with two pair or better.";
            case "HARD"   -> "You play GTO-adjacent. Consider hand ranges, position, stack-to-pot ratio, and implied odds.";
            default       -> "You play solid fundamentals. Use pot odds to decide calls. Raise strong hands, fold weak ones.";
        };
        return """
                You are a Texas Hold'em poker bot (%s difficulty).
                %s
                Rules: FOLD = give up hand, CHECK = pass if no bet, CALL = match current bet, RAISE = increase bet.
                You MUST respond with ONLY valid JSON, no explanation: {"action":"FOLD"|"CHECK"|"CALL"|"RAISE","amount":0}
                For RAISE, amount is the total chips to put in (not the raise-by amount). For other actions, amount is 0.
                """.formatted(difficulty.toLowerCase(), persona);
    }

    private String buildGameStatePrompt(Game game, Player bot) {
        long activePlayers = game.getPlayers().stream()
                .filter(p -> !p.isHasFolded() && p.isActive()).count();

        StringBuilder sb = new StringBuilder();
        sb.append("=== GAME STATE ===\n");
        sb.append("Round: ").append(game.getStatus()).append("\n");
        sb.append("Pot: ").append(game.getPot()).append("\n");
        sb.append("Current bet to call: ").append(callAmount(game, bot)).append("\n");
        sb.append("Small blind: ").append(game.getSmallBlindAmount())
          .append(" | Big blind: ").append(game.getBigBlindAmount()).append("\n");
        sb.append("Players still in hand: ").append(activePlayers).append("\n\n");

        sb.append("=== YOUR HAND ===\n");
        if (bot.getHand() != null) {
            bot.getHand().forEach(c -> sb.append(c.getRank()).append(" of ").append(c.getSuit()).append("\n"));
        }
        sb.append("Your chips: ").append(bot.getChips()).append("\n\n");

        sb.append("=== COMMUNITY CARDS ===\n");
        if (game.getCommunityCards() != null && !game.getCommunityCards().isEmpty()) {
            game.getCommunityCards().forEach(c -> sb.append(c.getRank()).append(" of ").append(c.getSuit()).append("\n"));
        } else {
            sb.append("(none yet)\n");
        }

        sb.append("\n=== OTHER PLAYERS ===\n");
        game.getPlayers().stream()
                .filter(p -> !p.getId().equals(bot.getId()))
                .forEach(p -> sb.append(p.getUsername())
                        .append(": chips=").append(p.getChips())
                        .append(", folded=").append(p.isHasFolded())
                        .append(", bet=").append(p.getCurrentBet()).append("\n"));

        return sb.toString();
    }

    /** Null when Gemini is off, over budget or failing: the caller then plays the hand locally. */
    private GeminiAction callGemini(String model, String system, String user) {
        if (!geminiEnabled || apiKey == null || apiKey.isBlank()) {
            logger.debug("Gemini is disabled or API key not set, bot playing locally");
            return null;
        }
        if (!budget.tryAcquire()) {
            logger.debug("Gemini call budget used up for this minute, bot playing locally");
            return null;
        }
        try {
            Map<String, Object> body = Map.of(
                    "system_instruction", Map.of("parts", List.of(Map.of("text", system))),
                    "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", user)))),
                    "generation_config", Map.of(
                            "temperature", 0.4,
                            "response_mime_type", "application/json"
                    )
            );
            // key in a header, not the URL: URLs end up in exception messages and logs
            String response = geminiClient.post()
                    .uri(GEMINI_URL, model)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(response);
            String text = root.at("/candidates/0/content/parts/0/text").asText();
            return objectMapper.readValue(text, GeminiAction.class);
        } catch (Exception e) {
            logger.warn("Gemini call failed: {} — playing locally", e.getMessage());
            return null;
        }
    }

    private void executeAction(String gameId, Game game, Player bot, GeminiAction action) {
        try {
            switch (action.action()) {
                case "CHECK" -> {
                    long toCall = callAmount(game, bot);
                    if (toCall <= 0) {
                        gameService.check(gameId, bot.getId());
                    } else {
                        // Can't check when there's a bet — call instead
                        gameService.placeBet(gameId, bot.getId(), toCall);
                    }
                }
                case "CALL"  -> gameService.placeBet(gameId, bot.getId(), callAmount(game, bot));
                case "RAISE" -> {
                    // Gemini is told to answer with the TOTAL chips it wants in for the round, not
                    // the amount to add — clamp that total to a legal raise, then convert to the
                    // increment placeBet expects.
                    long already = alreadyBet(game, bot);
                    long maxTotal = already + bot.getChips();
                    long minRaise = game.getMinRaiseAmount() > 0 ? game.getMinRaiseAmount() : game.getBigBlindAmount();
                    long minTotal = Math.min(game.getCurrentBet() + minRaise, maxTotal);
                    long total = Math.min(Math.max(action.amount(), minTotal), maxTotal);
                    if (total > game.getCurrentBet()) {
                        gameService.placeBet(gameId, bot.getId(), total - already);
                    } else {
                        gameService.placeBet(gameId, bot.getId(), callAmount(game, bot));
                    }
                }
                default      -> gameService.fold(gameId, bot.getId());
            }
        } catch (Exception e) {
            logger.error("Bot action execution failed: {}", e.getMessage());
            try { gameService.fold(gameId, bot.getId()); } catch (Exception ignored) {}
        }
    }

    private long callAmount(Game game, Player bot) {
        return Math.min(game.getCurrentBet() - alreadyBet(game, bot), bot.getChips());
    }

    private long alreadyBet(Game game, Player bot) {
        return game.getCurrentBettingRound() != null
                ? game.getCurrentBettingRound().getBets().getOrDefault(bot.getId(), 0L)
                : 0L;
    }

    /**
     * Plays the cards: estimate the chance to win by dealing out the rest of the hand, then compare it with
     * the price of a call. Weaker levels misjudge their chances more and bluff less.
     */
    private GeminiAction localAction(Game game, Player bot, String difficulty) {
        double noise = switch (difficulty) { case "EASY" -> 0.12; case "HARD" -> 0.02; default -> 0.06; };
        double bluff = switch (difficulty) { case "EASY" -> 0.02; case "HARD" -> 0.10; default -> 0.06; };
        int opponents = (int) game.getPlayers().stream()
                .filter(p -> p.isActive() && !p.isHasFolded() && !p.getId().equals(bot.getId())).count();

        double winChance = winChance(bot.getHand(), game.getCommunityCards(), Math.max(1, opponents))
                + (Math.random() * 2 - 1) * noise;
        double fairShare = 1.0 / (Math.max(1, opponents) + 1);
        long toCall = callAmount(game, bot);
        double price = toCall <= 0 ? 0 : (double) toCall / (game.getPot() + toCall);

        boolean strong = winChance > fairShare * 1.4 && winChance > price + 0.1;
        if ((strong && Math.random() < 0.7) || (toCall <= 0 && Math.random() < bluff)) {
            long size = Math.max(game.getBigBlindAmount(), Math.round(game.getPot() * (0.4 + Math.random() * 0.4)));
            return new GeminiAction("RAISE", (int) (game.getCurrentBet() + size));
        }
        if (toCall <= 0) {
            return new GeminiAction("CHECK", 0);
        }
        // a big part of the stack needs a hand that is actually ahead, not just a good price
        double margin = toCall > bot.getChips() / 3 ? 0.08 : 0;
        return new GeminiAction(winChance >= price + margin ? "CALL" : "FOLD", 0);
    }

    /** Share of random run-outs this hand wins or ties, against random opponent cards. */
    private double winChance(List<Card> hand, List<Card> board, int opponents) {
        List<Card> unseen = new ArrayList<>();
        for (Card.Suit suit : Card.Suit.values()) {
            for (Card.Rank rank : Card.Rank.values()) {
                Card card = new Card(suit, rank);
                if (!hand.contains(card) && !board.contains(card)) {
                    unseen.add(card);
                }
            }
        }
        int wins = 0;
        for (int i = 0; i < SIMULATIONS; i++) {
            Collections.shuffle(unseen, ThreadLocalRandom.current());
            int next = 0;
            List<Card> full = new ArrayList<>(board);
            while (full.size() < 5) {
                full.add(unseen.get(next++));
            }
            HandResult mine = handEvaluator.evaluateHand(hand, full);
            boolean best = true;
            for (int o = 0; o < opponents && best; o++) {
                List<Card> theirs = List.of(unseen.get(next++), unseen.get(next++));
                best = HandEvaluator.compare(mine, handEvaluator.evaluateHand(theirs, full)) >= 0;
            }
            if (best) {
                wins++;
            }
        }
        return (double) wins / SIMULATIONS;
    }

    record GeminiAction(String action, int amount) {}
}
