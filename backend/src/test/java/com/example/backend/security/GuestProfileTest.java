package com.example.backend.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class GuestProfileTest {

    @Test
    void namesAreTidiedAndMustBeTwoToSixteenCharacters() {
        assertEquals("Asha K", GuestProfile.of("  Asha \n  K ", "3").name());
        assertThrows(IllegalArgumentException.class, () -> GuestProfile.of("A", "3"));
        assertThrows(IllegalArgumentException.class, () -> GuestProfile.of("x".repeat(17), "3"));
        assertEquals("Guest", GuestProfile.of(null, null).name());
    }

    @Test
    void anUnknownAvatarFallsBackToTheFirst() {
        assertEquals("12", GuestProfile.of("Asha", "12").avatar());
        for (String bad : new String[] {"13", "0", "https://evil.example/x.png", null}) {
            assertEquals("1", GuestProfile.of("Asha", bad).avatar());
        }
    }
}
