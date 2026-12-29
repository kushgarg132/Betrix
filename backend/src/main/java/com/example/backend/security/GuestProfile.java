package com.example.backend.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** The name and picture a guest chose. Carried in the guest token, so there is no user record. */
public record GuestProfile(String name, String avatar) {

    private static final int AVATARS = 12;

    /** Checks and tidies what the browser sent. Without a name the guest is called "Guest". */
    public static GuestProfile of(String name, String avatar) {
        String tidy = name == null ? "Guest" : name.replaceAll("\\p{C}", " ").replaceAll("\\s+", " ").strip();
        if (tidy.length() < 2 || tidy.length() > 16) {
            throw new IllegalArgumentException("Your name must be 2 to 16 characters");
        }
        boolean known = avatar != null && avatar.matches("[1-9]\\d?") && Integer.parseInt(avatar) <= AVATARS;
        return new GuestProfile(tidy, known ? avatar : "1");
    }

    /** The calling guest's profile, or null for anyone else. */
    public static GuestProfile current() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getDetails() instanceof GuestProfile profile ? profile : null;
    }
}
