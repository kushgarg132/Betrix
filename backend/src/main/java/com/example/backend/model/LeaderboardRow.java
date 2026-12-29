package com.example.backend.model;

public record LeaderboardRow(String name, String avatar, boolean isYou, int nights, long net, long bestNight) {
}
