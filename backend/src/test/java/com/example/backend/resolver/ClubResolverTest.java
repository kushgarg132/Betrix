package com.example.backend.resolver;

import com.example.backend.entity.Club;
import com.example.backend.entity.Night;
import com.example.backend.model.ClubMember;
import com.example.backend.model.NightRecord;
import com.example.backend.model.NightResult;
import com.example.backend.security.AuthRateLimiter;
import com.example.backend.service.ClubService;
import com.example.backend.service.NightService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Usernames of accounts contain the Google account number, so members and players never see each other's. */
class ClubResolverTest {

    private final ClubService clubs = mock(ClubService.class);
    private final NightService nights = mock(NightService.class);
    private final ClubResolver resolver = new ClubResolver(clubs, nights, new AuthRateLimiter(100));
    private final ObjectMapper json = new ObjectMapper().findAndRegisterModules();

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void noAnswerCarriesAUsername() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("google-1", "x", List.of()));
        Club club = new Club();
        club.setId("c");
        club.setJoinCode("ABCD2345");
        club.setOwnerUsername("google-2");
        club.getMembers().add(new ClubMember("m1", "google-1", "Asha", null, null));
        club.getMembers().add(new ClubMember("m2", "google-2", "Ravi", null, null));
        when(clubs.get("google-1", "c")).thenReturn(club);
        when(clubs.byCode("ABCD2345")).thenReturn(club);
        Night night = new Night();
        night.setId("n");
        night.setHostUsername("google-2");
        night.setRecord(new NightRecord());
        night.getResults().add(new NightResult("google-2", "Ravi", null, 1, 2, 1, 1));
        when(nights.visible("n", "google-1")).thenReturn(night);

        String answers = json.writeValueAsString(List.of(resolver.club("c"), resolver.clubByCode("ABCD2345"),
                resolver.night("n")));

        assertFalse(answers.contains("google-"), answers);
        assertFalse(resolver.club("c").isOwner());
        assertTrue(resolver.club("c").members().get(1).isOwner());
        assertTrue(resolver.club("c").members().get(0).isYou());
        assertEquals(1, resolver.night("n").results().get(0).net());
    }

    @Test
    void aNightLinksOnlyMembersToItsClub() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("google-1", "x", List.of()));
        Night night = new Night();
        night.setClubId("c");
        night.setRecord(new NightRecord());
        when(nights.visible("n", "google-1")).thenReturn(night);

        assertNull(resolver.night("n").clubId());
        when(clubs.isMember("google-1", "c")).thenReturn(true);
        assertEquals("c", resolver.night("n").clubId());
    }

    @Test
    void aClubLinkWorksBeforeSigningIn() {
        Club club = new Club();
        club.setId("c");
        club.setName("Thursday Club");
        when(clubs.byCode("ABCD2345")).thenReturn(club);

        assertEquals("Thursday Club", resolver.clubByCode("ABCD2345").name());
        assertFalse(resolver.clubByCode("ABCD2345").isMember());
    }
}
