package com.example.backend.model;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/** One person's part in a finished hand. The cards are always kept; shown says whether others may see them. */
@Data
public class HandPlayer {
    private String username;
    private String name;
    private String avatar;
    private List<Card> cards = new ArrayList<>();
    private boolean shown;
    private boolean folded;
    private long won;
    private HandResult.HandRank rank; // only after a showdown
}
