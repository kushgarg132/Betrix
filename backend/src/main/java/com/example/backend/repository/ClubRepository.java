package com.example.backend.repository;

import com.example.backend.entity.Club;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ClubRepository extends MongoRepository<Club, String> {
    List<Club> findByMembersUsername(String username);

    Optional<Club> findByJoinCode(String joinCode);
}
