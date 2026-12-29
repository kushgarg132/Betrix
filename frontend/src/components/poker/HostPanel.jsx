import React, { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import AddBotButton from './AddBotButton';
import { END_NIGHT, REMOVE_PLAYER, SET_BLINDS, SET_PAUSED, SET_PUBLIC_TABLE, START_HAND } from '@/graphql/mutations';
import { BLIND_PRESETS, formatBlinds } from '@/lib/utils';

/** Everything only the host can do. The server checks it again. */
export default function HostPanel({ game, heroId, open, onClose }) {
  const [confirm, setConfirm] = useState(null); // a player id, or 'end'
  const run = (mutate, variables) => mutate({ variables: { gameId: game.id, ...variables } })
    .catch((e) => toast.error(e.message));
  const [setPaused] = useMutation(SET_PAUSED);
  const [startHand] = useMutation(START_HAND);
  const [setBlinds] = useMutation(SET_BLINDS);
  const [setPublic] = useMutation(SET_PUBLIC_TABLE);
  const [removePlayer] = useMutation(REMOVE_PLAYER);
  const [endNight] = useMutation(END_NIGHT);

  const bigBlind = game.nextBigBlind || game.bigBlindAmount;
  const others = game.players.filter((p) => p.id !== heroId);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setConfirm(null); onClose(); } }}>
      <DialogContent className="max-w-[420px] max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Run the table</DialogTitle>
          <DialogDescription>Only you see this. If you leave, the next person seated takes over.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <Button variant="surface" className="w-full"
            onClick={() => (game.paused ? run(startHand) : run(setPaused, { paused: true }))}>
            {game.paused ? 'Deal the next hand' : 'Pause after this hand'}
          </Button>

          <section>
            <h3 className="text-sm font-semibold text-text mb-2">Blinds, from the next hand</h3>
            <div className="grid grid-cols-3 gap-2">
              {BLIND_PRESETS.map((p) => (
                <Button key={p.big} variant={p.big === bigBlind ? 'outline' : 'surface'} aria-pressed={p.big === bigBlind}
                  className="font-mono tabular-nums px-2"
                  onClick={() => run(setBlinds, { smallBlindAmount: p.small, bigBlindAmount: p.big })}>
                  {formatBlinds(p.small, p.big)}
                </Button>
              ))}
            </div>
          </section>

          <label className="flex items-center justify-between gap-3 min-h-11 text-sm text-text cursor-pointer">
            Show in the open list, so anyone can join
            <input type="checkbox" className="size-5 accent-neon-cyan" checked={!!game.publicTable}
              onChange={(e) => run(setPublic, { publicTable: e.target.checked })} />
          </label>

          {others.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-text mb-1">Players</h3>
              <ul>
                {others.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 min-h-12 text-sm text-text">
                    <span className="truncate">{p.name}{p.isBot && <span className="text-text-dim text-xs"> bot</span>}</span>
                    <Button variant={confirm === p.id ? 'danger' : 'ghost'} className="shrink-0"
                      aria-label={confirm === p.id ? `Tap again to remove ${p.name}` : `Remove ${p.name}`}
                      onClick={() => {
                        if (!p.isBot && confirm !== p.id) { setConfirm(p.id); return; }
                        setConfirm(null);
                        run(removePlayer, { playerId: p.id });
                      }}>
                      {confirm === p.id ? 'Remove for tonight?' : 'Remove'}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {game.players.length < game.maxPlayers && <AddBotButton gameId={game.id} />}

          <Button variant="danger" className="w-full" disabled={game.ending}
            onClick={() => (confirm === 'end' ? run(endNight).then(onClose) : setConfirm('end'))}>
            {game.ending ? 'Ending after this hand' : confirm === 'end' ? 'Tap again to end the night' : 'End the night'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
