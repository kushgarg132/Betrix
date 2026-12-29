package com.example.backend.repository;

import com.example.backend.entity.Hand;
import org.springframework.data.domain.Limit;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface HandRepository extends MongoRepository<Hand, String> {
    List<Hand> findByGameIdAndNumberLessThanOrderByNumberDesc(String gameId, int number, Limit limit);

    List<Hand> findByPlayersUsername(String username);
}
