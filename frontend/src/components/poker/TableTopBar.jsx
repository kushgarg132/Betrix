import React, { useState } from 'react';
import { LogOut, MessageSquare, Settings2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import ConnectionPill from './ConnectionPill';
import { shareInvite } from '@/lib/invite';
import { formatBlinds } from '@/lib/utils';

/** Table header: leave (with confirm), table code + blinds, connection pill, invite, host controls, chat toggle. */
export default function TableTopBar({ game, status, isHost, onHost, watching, onLeave, onOpenChat, unread }) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="h-14 flex items-center gap-2 px-3 border-b border-border bg-surface/80 backdrop-blur">
      <Button variant="ghost" size="icon" aria-label={watching ? 'Stop watching' : 'Leave table'} onClick={() => (watching ? onLeave() : setConfirmOpen(true))}>
        <LogOut size={18} />
      </Button>

      <div className="flex-1 flex items-center justify-center gap-2 font-mono text-sm text-text-muted">
        <span className="text-text">{game?.code}</span>
        <span className="text-text-dim">{formatBlinds(game?.smallBlindAmount, game?.bigBlindAmount)}</span>
      </div>

      <ConnectionPill status={status} />

      <Button variant="ghost" size="icon" aria-label="Invite friends" onClick={() => shareInvite(game.code)}>
        <UserPlus size={18} />
      </Button>
      {isHost && (
        <Button variant="ghost" size="icon" aria-label="Run the table" onClick={onHost}>
          <Settings2 size={18} />
        </Button>
      )}

      <Button
        variant="ghost"
        size="icon"
        className="relative lg:hidden"
        aria-label="Open chat"
        onClick={onOpenChat}
      >
        <MessageSquare size={18} />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-neon-magenta" />}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave the table?</DialogTitle>
            <DialogDescription>Your chips stay on your account for tonight. Come back with the same link and you get them back.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Stay</Button>
            <Button variant="danger" onClick={() => { setConfirmOpen(false); onLeave(); }}>Leave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
