package com.example.backend.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** This guest turned out to be this account. One per guest, forever. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "guest_claims")
public class GuestClaim {
    @Id
    private String guestUsername;
    private String username;
}
