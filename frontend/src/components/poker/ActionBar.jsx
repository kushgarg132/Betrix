import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { shareInvite } from '@/lib/invite';
import { formatBlinds, formatChips } from '@/lib/utils';

const SNAP_LABELS = ['½ Pot', 'Pot', 'All In'];

const BETTING = ['STARTING', 'PRE_FLOP_BETTING', 'FLOP_BETTING', 'TURN_BETTING', 'RIVER_BETTING'];
const BUY_IN = 10000; // the server decides (game.buy-in); this is only the label
const NO_PLANS = { autoAction: 'NONE' };

function Toggle({ on, className, ...props }) {
  return <Button variant={on ? 'outline' : 'surface'} aria-pressed={!!on} className={className} {...props} />;
}

/** Pinned bottom action bar: between hands, waiting for your turn (choose your next move), or your turn. */
export default function ActionBar({ game, hero, heroIndex, isMyTurn, online, actions, plans = NO_PLANS, onHost, mayShow }) {
  const [showRaiseSlider, setShowRaiseSlider] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState(0);

  const disabled = !online;
  const myChips = hero?.chips ?? 0;
  const currentBet = game?.currentBet ?? 0;
  const playerCurrentBet = game?.currentBettingRound?.bets?.[hero?.id] ?? 0;
  const toCall = Math.max(0, currentBet - playerCurrentBet);
  const callAmount = Math.min(toCall, myChips); // a short stack calls all in
  const callLabel = toCall >= myChips ? `Call all in ${formatChips(callAmount)}` : `Call ${formatChips(callAmount)}`;
  const pot = game?.pot ?? 0;
  // Raise amounts are totals for this round; only the difference is sent (see handleRaiseSubmit)
  const maxRaise = myChips + playerCurrentBet;
  const minRaise = Math.min(currentBet + (game?.minRaiseAmount || game?.bigBlindAmount || 0), maxRaise);
  const canRaise = maxRaise > currentBet;

  const handleRaiseOpen = useCallback(() => {
    if (!canRaise) return;
    setRaiseAmount(minRaise);
    setShowRaiseSlider(true);
  }, [minRaise, canRaise]);

  const handleBet = useCallback((amount) => {
    actions.bet(amount)?.catch((e) => toast.error(e.message));
  }, [actions]);

  const handleCheck = useCallback(() => {
    actions.check()?.catch((e) => toast.error(e.message));
  }, [actions]);

  const handleFold = useCallback(() => {
    actions.fold()?.catch((e) => toast.error(e.message));
  }, [actions]);

  const handleRaiseSubmit = useCallback(() => {
    handleBet(raiseAmount - playerCurrentBet);
    setShowRaiseSlider(false);
  }, [raiseAmount, playerCurrentBet, handleBet]);

  const canCheck = toCall === 0;
  const betting = BETTING.includes(game?.status);
  // With a move already chosen the server plays it half a second into the turn; do not flash the buttons
  const planFits = plans.autoAction !== 'NONE' && !(plans.autoAction === 'CHECK' && !canCheck)
    && !(plans.autoAction === 'CALL' && plans.autoCallAmount !== toCall);
  const myMove = isMyTurn && !planFits;

  // Keyboard shortcuts (meaningful at lg:, where a keyboard is expected; harmless elsewhere since
  // mobile has no physical keyboard to trigger these): active on the hero's turn, online, and not
  // while typing in an input or textarea.
  useEffect(() => {
    if (!myMove || !online) return;
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'f' || e.key === 'F') handleFold();
      else if (e.key === 'c' || e.key === 'C') (canCheck ? handleCheck() : handleBet(callAmount));
      else if (e.key === 'r' || e.key === 'R') handleRaiseOpen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [myMove, online, canCheck, callAmount, handleFold, handleCheck, handleBet, handleRaiseOpen]);

  const containerClass = 'relative z-30 shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-surface/95 backdrop-blur border-t border-border';

  const run = (promise) => promise?.catch((e) => toast.error(e.message));
  const notice = game?.ending ? 'Last hand of the night'
    : game?.paused && betting ? 'The host pauses the game after this hand'
      : game?.nextBigBlind > 0 ? `Blinds ${formatBlinds(game.nextSmallBlind, game.nextBigBlind)} from the next hand` : null;
  const noticeLine = notice && <p className="text-center text-xs text-text-muted mb-2">{notice}</p>;

  if (!myMove) {
    const isHost = hero && game.hostUsername === hero.username;
    const inHand = betting && hero?.isActive && !hero.hasFolded;
    const broke = hero && !inHand && myChips < (game.bigBlindAmount ?? 0);
    const waitingForHost = !betting && (game.paused || game.status === 'WAITING');
    const seatFree = (game.players?.length ?? 0) < (game.maxPlayers ?? 0);
    const autoCall = plans.autoAction === 'CALL' && plans.autoCallAmount === toCall;
    const choose = (action, on, callAmountNow) => run(actions.setAuto(on ? { action: 'NONE' }
      : callAmountNow ? { action, callAmount: callAmountNow } : { action }));

    return (
      <div className={containerClass}>
        <div className="max-w-xl mx-auto space-y-2">
          {noticeLine}

          {mayShow && (
            <Button variant="outline" className="w-full h-12" disabled={disabled} onClick={() => run(actions.showCards())}>
              Show your cards
            </Button>
          )}

          {inHand && !hero.isAllIn && myChips > 0 && (
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Your next move">
              <Toggle className="h-12 px-2" disabled={disabled} on={plans.autoAction === 'CHECK_FOLD'}
                onClick={() => choose('CHECK_FOLD', plans.autoAction === 'CHECK_FOLD')}>Check / Fold</Toggle>
              {canCheck ? (
                <Toggle className="h-12 px-2" disabled={disabled} on={plans.autoAction === 'CHECK'}
                  onClick={() => choose('CHECK', plans.autoAction === 'CHECK')}>Check</Toggle>
              ) : (
                <Toggle className="h-12 px-2" disabled={disabled} on={autoCall}
                  onClick={() => choose('CALL', autoCall, toCall)}>{callLabel}</Toggle>
              )}
              <Toggle className="h-12 px-2" disabled={disabled} on={plans.autoAction === 'CALL_ANY'}
                onClick={() => choose('CALL_ANY', plans.autoAction === 'CALL_ANY')}>Call any</Toggle>
            </div>
          )}

          {waitingForHost && !broke && !hero?.isSittingOut && (isHost ? (
            <Button className="w-full h-12" disabled={disabled || (game.players?.length ?? 0) < 2}
              onClick={() => run(actions.startHand())}>
              Start hand
            </Button>
          ) : (
            <p className="text-center text-sm text-text-muted py-2">
              Waiting for {game.players?.find((p) => p.username === game.hostUsername)?.name ?? 'the host'} to start
            </p>
          ))}

          <div className="flex gap-2">
            {broke ? (
              <Button variant="success" className="flex-1" disabled={disabled} onClick={() => run(actions.rebuy())}>
                Rebuy {BUY_IN.toLocaleString('en')} chips
              </Button>
            ) : hero?.isSittingOut ? (
              <Button variant="success" className="flex-1" disabled={disabled} onClick={() => run(actions.sitIn())}>
                Sit in
              </Button>
            ) : (
              <Toggle className="flex-1" disabled={disabled} on={inHand && plans.sitOutNextHand}
                onClick={() => run(inHand && plans.sitOutNextHand ? actions.sitIn() : actions.sitOut())}>
                {inHand ? 'Sit out next hand' : 'Sit out'}
              </Toggle>
            )}
            <Toggle className="flex-1" disabled={disabled} on={plans.autoRebuy}
              onClick={() => run(actions.setAuto({ autoRebuy: !plans.autoRebuy }))}>
              Auto rebuy
            </Toggle>
          </div>

          {waitingForHost && seatFree && (
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => shareInvite(game.code)}>Invite friends</Button>
              {isHost && <Button variant="outline" className="flex-1" disabled={disabled} onClick={onHost}>Add bots</Button>}
            </div>
          )}
        </div>
      </div>
    );
  }

  // A pot-sized raise is on top of the call: match the bet, then add (a share of) the pot
  const potRaise = (share) => Math.min(maxRaise, Math.max(minRaise, currentBet + Math.floor((pot + callAmount) * share)));
  const snapPoints = [potRaise(0.5), potRaise(1), maxRaise];

  return (
    <div className={containerClass}>
      <div className="max-w-xl mx-auto">
        {noticeLine}
        <AnimatePresence>
          {showRaiseSlider && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2 }}
              className="absolute bottom-full inset-x-3 mb-2 mx-auto max-w-xl shadow-xl bg-surface-elevated border border-border rounded-[var(--radius-lg)] p-4"
            >
              <div className="flex gap-2 mb-3">
                {snapPoints.map((snap, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setRaiseAmount(snap)}
                    className={`flex-1 h-11 flex items-center justify-center rounded-[var(--radius)] text-xs font-semibold border transition-all duration-150 ${
                      raiseAmount === snap
                        ? 'bg-neon-cyan text-text-inverse border-neon-cyan'
                        : 'bg-surface text-text-muted border-border hover:text-text'
                    }`}
                  >
                    {SNAP_LABELS[i]}
                  </button>
                ))}
              </div>
              <Slider
                min={minRaise}
                max={maxRaise}
                step={game.bigBlindAmount ?? 1}
                value={[raiseAmount]}
                onValueChange={([v]) => setRaiseAmount(v)}
                className="mb-3"
              />
              <div className="flex items-center justify-between">
                <span className="text-text-dim text-xs">Raise to</span>
                <span className="text-neon-cyan font-bold text-lg">{formatChips(raiseAmount)}</span>
              </div>
              <Button className="w-full h-11 mt-3 glow-cyan" disabled={disabled} onClick={handleRaiseSubmit}>
                {raiseAmount === maxRaise ? 'All in' : 'Raise to'} {formatChips(raiseAmount)}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="danger"
            className="h-14 font-bold text-base"
            disabled={disabled}
            aria-label="Fold"
            onClick={handleFold}
          >
            Fold
          </Button>

          <Button
            variant="surface"
            className="h-14 font-bold text-base"
            disabled={disabled}
            aria-label={canCheck ? 'Check' : callLabel}
            onClick={() => (canCheck ? handleCheck() : handleBet(callAmount))}
          >
            {canCheck ? 'Check' : callLabel}
          </Button>

          <Button
            variant="default"
            className="h-14 font-bold text-base glow-cyan"
            disabled={disabled || !canRaise}
            aria-label="Raise"
            onClick={handleRaiseOpen}
          >
            Raise
          </Button>
        </div>
      </div>
    </div>
  );
}

/** In place of the action bar for someone without a seat. */
export function WatchBar({ game, onSit }) {
  const full = (game.players?.length ?? 0) >= (game.maxPlayers ?? 0);
  return (
    <div className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-surface/95 border-t border-border">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
        <p className="text-sm text-text-muted">{full ? 'You are watching. The table is full.' : 'You are watching'}</p>
        {!full && <Button className="h-12" onClick={onSit}>Take a seat</Button>}
      </div>
    </div>
  );
}
