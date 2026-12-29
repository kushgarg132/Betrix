import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { handName } from '@/lib/handName';
import { shareInvite } from '@/lib/invite';
import { play } from '@/lib/sounds';
import { cn, formatBlinds, formatChips } from '@/lib/utils';
import { useTurnClock } from './TurnRing';

const BETTING = ['STARTING', 'PRE_FLOP_BETTING', 'FLOP_BETTING', 'TURN_BETTING', 'RIVER_BETTING'];
const BUY_IN = 10000; // the server decides (game.buy-in); this is only the label
const NO_PLANS = { autoAction: 'NONE' };

const run = (promise) => promise?.catch((e) => toast.error(e.message));

/** The panel under the table. It keeps one height, so the table does not jump when your turn comes. */
function Panel({ children, clock }) {
  return (
    <section aria-label="Your move" className="relative z-30 shrink-0 @container bg-background border-t border-border">
      {clock}
      <div className="bar mx-auto max-w-[1200px] max-h-[55dvh] overflow-y-auto scrollbar-none flex flex-wrap items-center [align-content:safe_center] gap-x-2.5 gap-y-2 px-4 @min-[960px]:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </section>
  );
}

/** What you hold and what you have. `clock` is there on your turn. */
function Status({ title, chips, clock, notice }) {
  return (
    <div className="basis-full @min-[960px]:basis-56 flex @min-[960px]:flex-col items-baseline justify-between @min-[960px]:justify-center gap-x-4 min-w-0">
      <p className="font-semibold tracking-[-0.01em] @min-[960px]:font-normal @min-[960px]:font-display text-base @min-[960px]:text-2xl @min-[960px]:leading-tight @max-[960px]:truncate @min-[960px]:text-balance max-w-full">{title}</p>
      <p className="text-sm text-text-muted tabular-nums shrink-0">
        {clock ? <ChipsAndTime chips={chips} {...clock} /> : <>You have {formatChips(chips)}</>}
        {notice && <span className="block text-text">{notice}</span>}
      </p>
    </div>
  );
}

/** Your time, as a line along the top of the panel. Buzzes and rings when your turn begins, and rings again near its end. */
function TurnLine({ deadline, seconds }) {
  const { fraction, urgent } = useTurnClock(deadline, seconds);
  useEffect(() => { if (deadline) { navigator.vibrate?.(60); play('turn'); } }, [deadline]);
  useEffect(() => { if (urgent) play('hurry'); }, [urgent]);
  return (
    <span aria-hidden="true" className="absolute left-0 -top-px h-[3px] w-full origin-left bg-ember"
      style={{ transform: `scaleX(${fraction})`, transition: 'transform 250ms linear' }} />
  );
}

/** On a phone there is room for one of the two: your chips, and near the end the time. */
function ChipsAndTime({ chips, deadline, seconds, bank }) {
  const { remainingMs } = useTurnClock(deadline, seconds);
  const have = `You have ${formatChips(chips)}`;
  if (remainingMs == null) return have;
  const left = `${Math.ceil(remainingMs / 1000)} seconds ${bank ? 'of time bank' : 'left'}`;
  return (
    <>
      <span className="hidden @min-[640px]:inline">{have}. {left}</span>
      <span className="@min-[640px]:hidden">{remainingMs <= 10000 || bank ? left : have}</span>
    </>
  );
}

const Key = ({ children }) => <span aria-hidden="true" className="hidden @min-[960px]:inline text-xs font-medium opacity-60">{children}</span>;

function Toggle({ on, className, ...props }) {
  return <Button variant={on ? 'outline' : 'surface'} aria-pressed={!!on} className={className} {...props} />;
}

/** Your side of the table: your move, the move you plan, or what happens between hands. */
export default function ActionBar({ game, hero, hand, isMyTurn, online, actions, plans = NO_PLANS, onHost, mayShow }) {
  const disabled = !online;
  const myChips = hero?.chips ?? 0;
  const currentBet = game?.currentBet ?? 0;
  const already = game?.currentBettingRound?.bets?.[hero?.id] ?? 0;
  const toCall = Math.max(0, currentBet - already);
  const callAmount = Math.min(toCall, myChips); // a short stack calls all in
  const canCheck = toCall === 0;
  const callLabel = canCheck ? 'Check' : toCall >= myChips ? `Call all in ${formatChips(callAmount)}` : `Call ${formatChips(callAmount)}`;
  const betting = BETTING.includes(game?.status);
  // With a move already chosen the server plays it half a second into the turn; do not flash the buttons
  const planFits = plans.autoAction !== 'NONE' && !(plans.autoAction === 'CHECK' && !canCheck)
    && !(plans.autoAction === 'CALL' && plans.autoCallAmount !== toCall);

  const notice = game?.ending ? 'Last hand of the night'
    : game?.paused && betting ? 'The host pauses the game after this hand'
      : game?.nextBigBlind > 0 ? `Blinds ${formatBlinds(game.nextSmallBlind, game.nextBigBlind)} from the next hand` : null;
  const holding = hero?.hasFolded && betting ? 'You folded' : handName(hand, game?.communityCards);

  if (isMyTurn && !planFits) {
    return <MyMove {...{ game, hero, actions, disabled, myChips, currentBet, already, callAmount, callLabel, canCheck, notice }} title={holding || 'Your turn'} />;
  }

  const isHost = hero && game.hostUsername === hero.username;
  const inHand = betting && hero?.isActive && !hero.hasFolded;
  const broke = hero && !inHand && myChips < (game.bigBlindAmount ?? 0);
  const waitingForHost = !betting && (game.paused || game.status === 'WAITING');
  const seatFree = (game.players?.length ?? 0) < (game.maxPlayers ?? 0);
  const mayStart = waitingForHost && !broke && !hero?.isSittingOut;
  const autoCall = plans.autoAction === 'CALL' && plans.autoCallAmount === toCall;
  const choose = (action, on, amount) => run(actions.setAuto(on ? { action: 'NONE' } : amount ? { action, callAmount: amount } : { action }));
  const planning = inHand && !hero.isAllIn && myChips > 0;
  const hostName = game.players?.find((p) => p.username === game.hostUsername)?.name ?? 'the host';
  const title = holding || (mayStart && !isHost ? `Waiting for ${hostName} to start` : hero?.isSittingOut ? 'You are sitting out'
    : broke ? 'You are out of chips' : waitingForHost ? 'Ready when you are' : 'Next hand soon');
  const wide = 'basis-full @min-[640px]:basis-0 grow';

  return (
    <Panel>
      <Status title={title} chips={myChips} notice={notice} />

      {mayShow && <Button variant="outline" size="lg" className={wide} disabled={disabled} onClick={() => run(actions.showCards())}>Show your cards</Button>}

      {planning && (
        <div className={cn(wide, '@min-[640px]:grow-[2] flex flex-wrap gap-2 *:grow *:basis-[30%]')} role="group" aria-label="Your next move">
          <Toggle size="lg" className="px-2 text-sm" disabled={disabled} on={plans.autoAction === 'CHECK_FOLD'}
            onClick={() => choose('CHECK_FOLD', plans.autoAction === 'CHECK_FOLD')}>Check / Fold</Toggle>
          {canCheck ? (
            <Toggle size="lg" className="px-2 text-sm" disabled={disabled} on={plans.autoAction === 'CHECK'}
              onClick={() => choose('CHECK', plans.autoAction === 'CHECK')}>Check</Toggle>
          ) : (
            <Toggle size="lg" className="px-2 text-sm" disabled={disabled} on={autoCall}
              onClick={() => choose('CALL', autoCall, toCall)}>{callLabel}</Toggle>
          )}
          <Toggle size="lg" className="px-2 text-sm" disabled={disabled} on={plans.autoAction === 'CALL_ANY'}
            onClick={() => choose('CALL_ANY', plans.autoAction === 'CALL_ANY')}>Call any</Toggle>
        </div>
      )}

      {broke && <Button size="lg" className={wide} disabled={disabled} onClick={() => run(actions.rebuy())}>Rebuy {BUY_IN.toLocaleString('en-US')} chips</Button>}
      {!broke && hero?.isSittingOut && <Button size="lg" className={wide} disabled={disabled} onClick={() => run(actions.sitIn())}>Sit in</Button>}
      {mayStart && isHost && (
        <Button size="lg" className={wide} disabled={disabled || (game.players?.length ?? 0) < 2} onClick={() => run(actions.startHand())}>Start hand</Button>
      )}
      {waitingForHost && seatFree && (
        <div className={cn(wide, 'flex flex-wrap @min-[640px]:flex-nowrap gap-2')}>
          <Button variant="surface" size="lg" className="flex-1" onClick={() => shareInvite(game.code)}>Invite friends</Button>
          {isHost && <Button variant="surface" size="lg" className="flex-1" disabled={disabled} onClick={onHost}>Add bots</Button>}
        </div>
      )}

      <div className={cn(wide, 'flex flex-wrap @min-[640px]:flex-nowrap justify-center gap-2')}>
        {!broke && !hero?.isSittingOut && (
          <Toggle className="flex-1 font-medium" disabled={disabled} on={inHand && plans.sitOutNextHand}
            onClick={() => run(inHand && plans.sitOutNextHand ? actions.sitIn() : actions.sitOut())}>
            {inHand ? 'Sit out next hand' : 'Sit out'}
          </Toggle>
        )}
        <Toggle className="flex-1 font-medium" disabled={disabled} on={plans.autoRebuy}
          onClick={() => run(actions.setAuto({ autoRebuy: !plans.autoRebuy }))}>Auto rebuy</Toggle>
      </div>
    </Panel>
  );
}

function MyMove({ game, hero, actions, disabled, myChips, currentBet, already, callAmount, callLabel, canCheck, title, notice }) {
  // Raise amounts are totals for this street; only the difference is sent
  const most = myChips + already;
  const least = Math.min(currentBet + (game.minRaiseAmount || game.bigBlindAmount || 0), most);
  const canRaise = most > currentBet;
  const step = game.bigBlindAmount || 1;

  // The amount belongs to this bet on this street: a new bet to beat starts again from the least raise
  const spot = `${game.communityCards?.length}/${currentBet}/${least}`;
  const [picked, setPicked] = useState({});
  const amount = picked.spot === spot ? Math.min(most, Math.max(least, picked.amount)) : least;
  const pick = (value) => setPicked({ spot, amount: value });
  // A pot-sized raise is on top of the call: match the bet, then add (a share of) the pot
  const share = (part) => Math.min(most, Math.max(least, currentBet + Math.floor(((game.pot ?? 0) + callAmount) * part)));

  const fold = () => run(actions.fold());
  const call = () => run(canCheck ? actions.check() : actions.bet(callAmount));
  const raise = () => run(actions.bet(amount - already));

  const raiseRow = useRef(null);
  const keys = useRef({});
  keys.current = { f: fold, c: call, r: () => raiseRow.current?.querySelector('[role=slider], [data-raise]')?.focus() };
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.querySelector('[role=dialog]')) return;
      keys.current[e.key.toLowerCase()]?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled]);

  const deadline = game.currentPlayerActionDeadline;
  const seconds = game.usingTimeBank ? hero.timeBankMs / 1000 : game.playerActionTimeoutSeconds;
  const raiseLabel = `${amount === most ? 'All in' : currentBet ? 'Raise to' : 'Bet'} ${formatChips(amount)}`;

  return (
    <Panel clock={<TurnLine deadline={deadline} seconds={seconds} />}>
      <Status title={title} chips={myChips} notice={notice} clock={{ deadline, seconds, bank: game.usingTimeBank }} />

      <div className="basis-full @min-[640px]:basis-0 grow flex gap-2.5">
        <Button variant="surface" size="lg" className="@max-[640px]:px-6 @min-[640px]:px-5" disabled={disabled} onClick={fold}>Fold <Key>F</Key></Button>
        <Button size="lg" className="flex-1 px-4" disabled={disabled} onClick={call}>{callLabel} <Key>C</Key></Button>
      </div>

      {canRaise && (
        <div ref={raiseRow} className="basis-full @min-[640px]:basis-0 grow-[1.4] flex flex-wrap items-center gap-3">
          {least < most && (
            <div className="flex-1 min-w-32">
              <div className="flex justify-between -mb-1">
                {[['Half pot', share(0.5)], ['Pot', share(1)], ['All in', most]].map(([label, value]) => (
                  <button key={label} type="button" disabled={disabled} aria-pressed={amount === value} onClick={() => pick(value)}
                    className="min-h-11 px-1 text-sm font-medium cursor-pointer underline-offset-[6px] decoration-2 decoration-ember aria-pressed:underline disabled:opacity-40">
                    {label}
                  </button>
                ))}
              </div>
              <Slider aria-label="Raise to" min={least} max={most} step={step} value={[amount]} disabled={disabled}
                onValueChange={([v]) => pick(v > amount && v + step > most ? most : v)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); raise(); } }} />
            </div>
          )}
          <Button data-raise variant="surface" size="lg" className={cn('px-4 min-w-36', least === most && 'flex-1')} disabled={disabled} onClick={raise}>
            {raiseLabel} <Key>R</Key>
          </Button>
        </div>
      )}
    </Panel>
  );
}

/** In place of the action bar for someone without a seat. */
export function WatchBar({ game, onSit }) {
  const full = (game.players?.length ?? 0) >= (game.maxPlayers ?? 0);
  return (
    <Panel>
      <p className="grow text-text-muted">{full ? 'You are watching. The table is full.' : 'You are watching'}</p>
      {!full && <Button size="lg" onClick={onSit}>Take a seat</Button>}
    </Panel>
  );
}
