package com.example.backend.repository;

import com.example.backend.entity.Night;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.time.OffsetDateTime;
import java.util.List;

public interface NightRepository extends MongoRepository<Night, String> {
    List<Night> findByResultsUsernameOrderByEndedAtDesc(String username, Limit limit);

    List<Night> findByClubIdOrderByEndedAtDesc(String clubId, Limit limit);

    List<Night> findByClubIdAndEndedAtAfterOrderByEndedAtDesc(String clubId, OffsetDateTime since);
}
