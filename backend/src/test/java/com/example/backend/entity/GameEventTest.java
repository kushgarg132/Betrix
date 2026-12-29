package com.example.backend.entity;

import org.junit.jupiter.api.Test;
import org.springframework.data.mongodb.core.index.Indexed;

import static org.assertj.core.api.Assertions.assertThat;

class GameEventTest {

    @Test
    void eventsDeleteThemselvesAfterThirtyDays() throws Exception {
        Indexed ttl = GameEvent.class.getDeclaredField("timestamp").getAnnotation(Indexed.class);

        assertThat(ttl).isNotNull();
        assertThat(ttl.expireAfterSeconds()).isEqualTo(30 * 24 * 3600);
    }
}
