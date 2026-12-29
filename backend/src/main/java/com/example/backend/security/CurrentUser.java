package com.example.backend.security;

import com.example.backend.entity.User;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {
    private CurrentUser() {
    }

    /** Username of the authenticated caller, or null when anonymous. */
    public static String username() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !a.isAuthenticated() || a instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return a.getName();
    }

    /** What others call the caller: the guest's chosen name or the account's name. */
    public static String displayName() {
        GuestProfile guest = GuestProfile.current();
        if (guest != null) {
            return guest.name();
        }
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        return a != null && a.getPrincipal() instanceof User user ? user.getName() : "Guest";
    }
}
