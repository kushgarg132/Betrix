import React, { useState } from 'react';
import { LogOut, MessageSquare, Settings2, UserPlus, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import Wordmark from '@/components/ui/wordmark';
import ConnectionPill from './ConnectionPill';
import { shareInvite } from '@/lib/invite';
import { play, setSound, soundOn } from '@/lib/sounds';
import { formatBlinds } from '@/lib/utils';

const Label = ({ children }) => <span className="hidden lg:inline">{children}</span>;
const TOOL = 'px-0 w-11 lg:w-auto lg:px-3 text-sm';

/** Above the table: which table this is, and everything that is not playing. */
export default function TableTopBar({ game, status, isHost, onHost, watching, onLeave, onOpenChat, unread }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sound, setSoundState] = useState(soundOn);
  const toggleSound = () => { setSound(!sound); setSoundState(!sound); play('chips'); }; // says what you turned on

  return (
    <header className="shrink-0 h-14 short:h-11 lg:h-17 flex items-center lg:gap-1 pl-4 lg:pl-8 pr-2 lg:pr-5">
      <p className="flex-1 min-w-0 flex items-baseline gap-5 text-sm text-text-muted tabular-nums">
        <Wordmark className="hidden lg:inline text-2xl text-text" />
        <span className="min-w-0 leading-tight">
          <span className="block lg:inline text-text font-medium">{game?.code}</span><span className="hidden lg:inline">, </span>
          <span className="block lg:inline truncate max-lg:text-xs"><span className="max-lg:sr-only">blinds </span>{formatBlinds(game?.smallBlindAmount, game?.bigBlindAmount)}</span>
        </span>
      </p>

      <ConnectionPill status={status} />

      <Button variant="ghost" className={TOOL} aria-label="Invite friends" onClick={() => shareInvite(game.code)}>
        <UserPlus size={20} className="lg:hidden" /><Label>Invite</Label>
      </Button>
      <Button variant="ghost" className={TOOL} aria-label={sound ? 'Mute' : 'Unmute'} onClick={toggleSound}>
        {sound ? <Volume2 size={20} className="lg:hidden" /> : <VolumeX size={20} className="lg:hidden" />}<Label>{sound ? 'Mute' : 'Unmute'}</Label>
      </Button>
      {isHost && (
        <Button variant="ghost" className={TOOL} aria-label="Run the table" onClick={onHost}>
          <Settings2 size={20} className="lg:hidden" /><Label>Run the table</Label>
        </Button>
      )}
      <Button variant="ghost" className="relative px-0 w-11 lg:hidden" aria-label={unread > 0 ? `Open chat, ${unread} new` : 'Open chat'} onClick={onOpenChat}>
        <MessageSquare size={20} />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-ember" />}
      </Button>
      <Button variant="ghost" className={TOOL} aria-label={watching ? 'Stop watching' : 'Leave table'} onClick={() => (watching ? onLeave() : setConfirmOpen(true))}>
        <LogOut size={20} className="lg:hidden" /><Label>{watching ? 'Stop watching' : 'Leave'}</Label>
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave the table?</DialogTitle>
            <DialogDescription>Your chips are kept for tonight. Come back with the same link and you get them back.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Stay</Button>
            <Button variant="danger" onClick={() => { setConfirmOpen(false); onLeave(); }}>Leave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
