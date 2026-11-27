package com.example.backend.service;

import com.example.backend.entity.Game;
import com.example.backend.publisher.GameEventPublisher;
import com.example.backend.scheduler.GameScheduler;
import org.junit.jupiter.api.Test;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/** 2026-11-21: a run-out step fired after the hand had ended (WAITING) rescheduled itself every 2 s
 *  for six days, writing 248k RoundStartedEvents and filling the Atlas cluster. */
class AllInRunOutStopTest {

    @Test
    void runOutStepOnAFinishedHandStopsTheChain() {
        GameScheduler scheduler = mock(GameScheduler.class);
        GameEventPublisher events = mock(GameEventPublisher.class);
        BettingManager manager = new BettingManager(events, new HandEvaluator(), scheduler);
        Game g = new Game(5, 10);
        g.setStatus(Game.GameStatus.WAITING);

        manager.processAllInRound(g);

        verify(scheduler, never()).scheduleAllInAction(any());
        verify(events, never()).publishEvent(any());
    }
}
