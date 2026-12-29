package com.example.backend.model;

/** A change to a player's own plans. A null action or autoRebuy leaves that setting as it is. */
public record AutoOptions(AutoAction action, long callAmount, Boolean autoRebuy) {
}
