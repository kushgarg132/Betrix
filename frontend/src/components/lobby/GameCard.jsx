import React from 'react';
import { Button } from '@/components/ui/button';
import { formatBlinds } from '@/lib/utils';

/** One row in the list of open tables. */
export default function GameCard({ game, onJoin, primary = false }) {
  const { status, playerCount, maxPlayers, smallBlindAmount, bigBlindAmount, isYourGame } = game;
  const full = playerCount >= maxPlayers && !isYourGame;
  return (
    <div className="flex items-center justify-between gap-4 min-h-18 py-3">
      <span className="min-w-0">
        <span className="block text-base">{isYourGame ? 'Your table, blinds' : 'Blinds'} <span className="tabular-nums">{formatBlinds(smallBlindAmount, bigBlindAmount)}</span></span>
        <span className="block text-sm text-text-muted">{playerCount} of {maxPlayers} seated{status === 'WAITING' ? ', not started' : ''}</span>
      </span>
      <Button variant={primary ? 'default' : 'surface'} disabled={full} onClick={onJoin} className="shrink-0">
        {isYourGame ? 'Rejoin' : full ? 'Full' : 'Join'}
      </Button>
    </div>
  );
}
