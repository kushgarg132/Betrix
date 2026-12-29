import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { formatBlinds } from '@/lib/utils';

/** A club game that is being played right now. */
export default function LiveTable({ table, primary = true }) {
  const navigate = useNavigate();
  const full = table.playerCount >= table.maxPlayers && !table.isYourGame;
  return (
    <div className="flex items-center justify-between gap-3 py-4 pl-5 pr-4 rounded-[var(--radius-xl)] bg-surface-warm">
      <span className="min-w-0">
        <span className="block text-text font-semibold truncate">{table.hostName}&rsquo;s table is open</span>
        <span className="block text-text-muted text-sm truncate">
          {formatBlinds(table.smallBlindAmount, table.bigBlindAmount)}, {table.players.map((p) => p.name).join(', ') || 'nobody seated yet'}
        </span>
      </span>
      <Button variant={primary ? 'default' : 'surface'} className="shrink-0" onClick={() => navigate(`/game/${table.id}`, { state: full ? { watch: true } : { sit: true } })}>
        {table.isYourGame ? 'Rejoin' : full ? 'Watch' : 'Join'}
      </Button>
    </div>
  );
}
