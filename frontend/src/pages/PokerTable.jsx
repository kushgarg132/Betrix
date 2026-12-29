import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthContext } from '@/context/AuthContext';
import { useGame } from '@/hooks/useGame';
import { useConnectionStatus } from '@/hooks/useConnectionStatus';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import TableScene from '@/components/poker/TableScene';
import ActionBar, { WatchBar } from '@/components/poker/ActionBar';
import TableTopBar from '@/components/poker/TableTopBar';
import HostPanel from '@/components/poker/HostPanel';
import ChatDrawer from '@/components/poker/ChatDrawer';
import { ReactButton } from '@/components/poker/Reactions';
import { play, soundsBetween } from '@/lib/sounds';
import { describeResult } from '@/lib/showdown';
import { Skeleton } from '@/components/ui/skeleton';

export default function PokerTable() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const wide = useMediaQuery('(min-aspect-ratio: 1/1)');
  const short = useMediaQuery('(max-height: 500px)');
  const connection = useConnectionStatus();
  const { sit, watch } = useLocation().state ?? {};
  const watching = !!watch;
  const t = useGame(gameId, user?.username, !!sit, watching);
  const [hostOpen, setHostOpen] = useState(false);
  const leaving = useRef(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  // Holds the showdown reveal on screen even after a fast bot table starts the next hand
  // underneath — betting state keeps moving, only the overlay is held. Cached from t.showdown
  // rather than read live, since the reducer clears t.showdown as soon as the next hand starts.
  const [revealing, setRevealing] = useState(false);
  const [revealPayload, setRevealPayload] = useState(null);
  const [lastHand, setLastHand] = useState(null);

  const heard = useRef(null);
  useEffect(() => {
    soundsBetween(heard.current, t, user?.username).forEach(([name, n]) => play(name, n));
    heard.current = { game: t.game, showdown: t.showdown };
  }, [t.game, t.showdown]); // eslint-disable-line react-hooks/exhaustive-deps

  const { clearShowdown } = t;
  const endReveal = useCallback(() => { setRevealing(false); setRevealPayload(null); clearShowdown(); }, [clearShowdown]);
  useEffect(() => { if (t.showdown) { setRevealPayload(t.showdown); setLastHand(t.showdown); setRevealing(true); } }, [t.showdown]);
  useEffect(() => { if (chatOpen || desktop) setSeenChat(t.chat.length); }, [chatOpen, desktop, t.chat.length]);
  useEffect(() => {
    if (t.status === 'recap') navigate(`/night/${gameId}`, { replace: true });
    if (t.status === 'error') { toast.error(t.error); navigate('/', { replace: true }); }
  }, [t.status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // removed by the host during a hand: the server keeps the seat, folded, until the hand is over
    const gone = !watching && (t.heroIndex === -1 || t.hero?.leaving);
    if (t.status !== 'ready' || leaving.current || !(t.closed || gone)) return;
    if (t.recap && !watching) { navigate(`/night/${gameId}`, { replace: true }); return; }
    toast.info(t.closed ? 'This table has closed. Thanks for playing.' : 'You are no longer seated at this table.');
    navigate('/', { replace: true });
  }, [t.status, t.heroIndex, t.hero?.leaving, t.closed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (t.status !== 'ready') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-6 p-6" aria-busy="true">
        <Skeleton className="w-full max-w-sm aspect-[3/4] rounded-full" />
        <p className="text-text-muted text-sm">{watching ? 'Opening the table…' : 'Taking a seat…'}</p>
      </div>
    );
  }

  const isHost = t.game.hostUsername === user?.username;
  const leave = async () => {
    leaving.current = true;
    if (watching) { navigate('/', { replace: true }); return; }
    let recap = false;
    try { recap = await t.actions.leave(); } catch (e) { toast.error(e.message); }
    navigate(recap ? `/night/${gameId}` : '/', { replace: true }); // going back must not take the seat again
  };

  const react = (reaction) => t.actions.react(reaction).catch((e) => toast.error(e.message));
  const chat = {
    gameId, messages: t.chat, heroId: t.hero?.id, onSend: t.actions.sendChat,
    onReact: react, lastHand,
  };

  return (
    <div className="h-dvh flex flex-col bg-background overflow-hidden">
      <TableTopBar game={t.game} status={connection} onLeave={leave} watching={watching}
        isHost={isHost} onHost={() => setHostOpen(true)}
        onOpenChat={() => setChatOpen(true)} unread={t.chat.length - seenChat} />
      <div className="flex-1 flex min-h-0">
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 min-h-0 table-space">
            <TableScene game={t.game} heroIndex={t.heroIndex} hand={t.hand} shown={t.shown} reactions={t.reactions}
              showdown={revealing ? revealPayload : null}
              onShowdownDone={endReveal}
              orientation={wide ? (short ? 'short' : 'landscape') : 'portrait'}>
              {!desktop && t.hero && <ReactButton onReact={react} />}
            </TableScene>
          </div>
          {watching ? (
            <WatchBar game={t.game} onSit={() => navigate(`/game/${gameId}`, { replace: true, state: { sit: true } })} />
          ) : <ActionBar game={t.game} hero={t.hero} hand={t.hand} isMyTurn={t.isMyTurn}
            online={connection === 'online'} actions={t.actions} plans={t.plans} mayShow={t.mayShow} onHost={() => setHostOpen(true)} />}
        </main>
        {desktop && <ChatDrawer docked {...chat} />}
      </div>
      {!desktop && <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)} {...chat} />}
      {isHost && <HostPanel game={t.game} heroId={t.hero?.id} open={hostOpen} onClose={() => setHostOpen(false)} />}
      <div role="status" className="sr-only">{revealing && revealPayload ? describeResult(revealPayload, t.hero?.id).line : ''}</div>
      <div aria-live="polite" className="sr-only">{t.isMyTurn ? 'Your turn' : ''}</div>
    </div>
  );
}
