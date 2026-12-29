import React from 'react';
import { useNavigate } from 'react-router-dom';
import PlayerAvatar from '@/components/ui/player-avatar';
import { Button } from '@/components/ui/button';
import { formatBlinds } from '@/lib/utils';

/** A club game that is being played right now. */
export default function LiveTable({ table, primary = true }) {
  const navigate = useNavigate();
  const full = table.playerCount >= table.maxPlayers && !table.isYourGame;
  const others = table.players.map((p) => p.name).filter((name) => name !== table.hostName);
  return (
    <div className="flex items-center justify-between gap-4 py-4 pl-5 pr-4 rounded-[var(--radius-xl)] bg-surface-warm">
      <span aria-hidden="true" className="hidden sm:flex shrink-0 -space-x-3">
        {table.players.slice(0, 4).map((p) => (
          <span key={p.name} className="size-11 rounded-full overflow-hidden flex items-center justify-center bg-seat border border-border-strong"><PlayerAvatar avatar={p.avatar} name={p.name} /></span>
        ))}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-text font-semibold truncate">{table.hostName}&rsquo;s table is open</span>
        <span className="block text-text-muted text-sm truncate">
          {formatBlinds(table.smallBlindAmount, table.bigBlindAmount)}{others.length > 0 ? `, with ${others.join(', ')}` : table.players.length === 0 && ', nobody seated yet'}
        </span>
      </span>
      <Button variant={primary ? 'default' : 'surface'} className="shrink-0" onClick={() => navigate(`/game/${table.id}`, { state: full ? { watch: true } : { sit: true } })}>
        {table.isYourGame ? 'Rejoin' : full ? 'Watch' : 'Join'}
      </Button>
    </div>
  );
}
