import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import BottomSheet from '@/components/layout/BottomSheet';
import { describeHand } from '@/lib/handName';
import { cn, formatChips } from '@/lib/utils';
import HandHistory from './HandHistory';
import PokerCard from './PokerCard';
import Reactions from './Reactions';

const HAND_RANKINGS = [
  ['Royal flush', 'Ten to ace, one suit'],
  ['Straight flush', 'Five in a row, one suit'],
  ['Four of a kind', 'Four of one rank'],
  ['Full house', 'Three of a kind and a pair'],
  ['Flush', 'Five of one suit'],
  ['Straight', 'Five in a row'],
  ['Three of a kind', 'Three of one rank'],
  ['Two pair', 'Two different pairs'],
  ['Pair', 'Two of one rank'],
  ['High card', 'Nothing else: the highest card'],
];

function LastHand({ result, className }) {
  const winners = result.winners || [];
  if (!winners.length) return null;
  const cards = result.bestHand && result.game?.players?.find((p) => p.id === winners[0].id)?.hand;
  return (
    <div className={cn('shrink-0 py-5 border-b border-border', className)}>
      <p className="text-sm font-medium">
        Last hand, {winners.map((w) => w.name).join(' and ')} won {formatChips(winners.reduce((sum, w) => sum + (w.lastWinAmount || 0), 0))}
      </p>
      <div className="flex items-center gap-1.5 mt-3 text-sm text-text-muted">
        {cards?.map((c) => <PokerCard key={c.rank + c.suit} card={c} size="xs" />)}
        <span className={cards?.length ? 'ml-2' : ''}>{result.bestHand ? describeHand(result.bestHand) : 'Everyone else folded'}</span>
      </div>
    </div>
  );
}

function ChatPanel({ messages, heroId, onSend, onReact, lastHand, pinned }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [messages.length]);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await onSend(text.trim());
      setText((now) => (now === text ? '' : now)); // they may have started the next one
    } catch {
      toast.error('Your message was not sent. Try again.');
    }
    setSending(false);
  };
  return (
    <div className="flex flex-col h-full min-h-0">
      {lastHand && pinned && <LastHand result={lastHand} className="mx-6" />}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 scrollbar-none flex flex-col">
        {lastHand && !pinned && <LastHand result={lastHand} />}
        <ol className="mt-auto py-4 space-y-4" aria-label="Messages">
          {messages.length === 0 && <li className="text-text-muted text-sm">Say hello. Everyone at the table sees it.</li>}
          {messages.map((m) => (
            <li key={`${m.timestamp}-${m.senderId}`} className="[overflow-wrap:anywhere]">
              <span className="block text-sm text-text-muted">{m.senderId === heroId ? 'You' : m.senderName}</span>
              {m.message}
            </li>
          ))}
          <li ref={end} aria-hidden="true" />
        </ol>
      </div>
      {heroId && (
        <div className="shrink-0 px-6 pb-6 pt-2 space-y-3">
          <Reactions onReact={onReact} />
          <form className="flex gap-2" onSubmit={send}>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something" aria-label="Message" maxLength={500} enterKeyHint="send" />
            <Button type="submit" variant="surface" size="icon" className="size-13 shrink-0" aria-label="Send chat message"><Send size={18} /></Button>
          </form>
        </div>
      )}
    </div>
  );
}

function RankingsPanel() {
  return (
    <ol className="px-6 pb-6 divide-y divide-border">
      {HAND_RANKINGS.map(([name, what]) => (
        <li key={name} className="py-2.5"><span className="block font-medium">{name}</span><span className="text-sm text-text-muted">{what}</span></li>
      ))}
    </ol>
  );
}

function ChatTabs({ gameId, ...chat }) {
  return (
    <Tabs defaultValue="chat" className="flex flex-col flex-1 min-h-0">
      <TabsList className="shrink-0 px-6 pt-1 gap-6 overflow-x-auto scrollbar-none">
        <TabsTrigger value="chat" className="px-0">Chat</TabsTrigger>
        <TabsTrigger value="hands" className="px-0">Hands</TabsTrigger>
        <TabsTrigger value="rankings" className="px-0">Rankings</TabsTrigger>
      </TabsList>
      <TabsContent value="chat" className="flex-1 min-h-0 mt-0"><ChatPanel {...chat} /></TabsContent>
      <TabsContent value="hands" className="flex-1 min-h-0 overflow-y-auto px-6 pb-3"><HandHistory gameId={gameId} live /></TabsContent>
      <TabsContent value="rankings" className="flex-1 min-h-0 overflow-y-auto"><RankingsPanel /></TabsContent>
    </Tabs>
  );
}

/** Beside the table on a computer, a sheet from the bottom everywhere else. */
export default function ChatDrawer({ open, onClose, docked, ...tabs }) {
  if (docked) return <aside aria-label="Chat and hands" className="w-[350px] border-l border-border bg-surface flex flex-col shrink-0"><ChatTabs pinned {...tabs} /></aside>;
  return (
    <BottomSheet open={open} onClose={onClose} title="At the table">
      <div className="flex flex-col h-[60dvh] -mx-5 -my-4"><ChatTabs {...tabs} /></div>
    </BottomSheet>
  );
}
