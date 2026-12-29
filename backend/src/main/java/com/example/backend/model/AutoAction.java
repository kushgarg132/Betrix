package com.example.backend.model;

/** What the server does for a player when their turn comes. CHECK and CALL wait for the player if the bet changed. */
public enum AutoAction {
    NONE, CHECK_FOLD, CHECK, CALL, CALL_ANY
}
