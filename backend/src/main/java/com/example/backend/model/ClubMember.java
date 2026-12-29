package com.example.backend.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;

/** The id is what other members see: the username holds the person's Google account number. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ClubMember {
    private String id;
    private String username;
    private String name;
    private String avatar;
    private OffsetDateTime joinedAt;
}
