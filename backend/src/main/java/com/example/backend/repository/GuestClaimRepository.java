package com.example.backend.repository;

import com.example.backend.entity.GuestClaim;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface GuestClaimRepository extends MongoRepository<GuestClaim, String> {
}
