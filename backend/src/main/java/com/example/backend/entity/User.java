package com.example.backend.entity;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.stream.Collectors;

@Data
@Document(collection = "users")
public class User implements UserDetails {
    @Id
    private String id;
    private String name;
    private String username;
    private String email;
    @org.springframework.data.mongodb.core.index.Indexed(unique = true, sparse = true)
    private String googleSub;
    private String avatarUrl;
    private int balance;
    private List<String> roles;
    private Date registrationDate = new Date(LocalDateTime.now(ZoneOffset.UTC).toInstant(java.time.ZoneOffset.UTC).toEpochMilli());
    private boolean enabled = true;
    private boolean isBot = false;
    private String botDifficulty;
    private int handsPlayed = 0;
    private int handsWon = 0;
    private int netProfit = 0;

    /** What they did under another name, for example as a guest, counts on their profile too. */
    public void addResults(int played, int won, long net) {
        handsPlayed += played;
        handsWon += won;
        netProfit += (int) net;
    }

    /** Google or guest sign-in only: there is no password. */
    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream()
                .map(role -> new SimpleGrantedAuthority(role.startsWith("ROLE_") ? role : "ROLE_" + role))
                .collect(Collectors.toList());
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }
}