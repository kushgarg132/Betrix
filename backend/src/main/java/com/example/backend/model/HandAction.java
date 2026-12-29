package com.example.backend.model;

import com.example.backend.entity.Game;

/** One line of a hand: who did what, on which street. amount is their total bet on that street, 0 for check and fold. */
public record HandAction(String name, BettingRound.RoundType street, Game.PlayerAction action, long amount) {
}
