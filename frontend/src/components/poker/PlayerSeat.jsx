import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { cn, formatChips } from '@/lib/utils';
import { cardKey } from '@/lib/showdown';
import PlayerAvatar from '@/components/ui/player-avatar';
import PokerCard from './PokerCard';
import TurnRing from './TurnRing';
import { Bet, Blind, Dealer, ReactionBubble } from './TableMarks';

/**
 * Someone else at the table: picture, name and chips, and in words what they are doing. `place` is
 * the middle of the picture in % of the table box; `cards` are only there once everyone may see them.
 */
export default function PlayerSeat({ player, place, landscape, isTurn, isDealer, isWinner, blind, cards, bet, highlight, reaction, deadline, timeoutSeconds, usingTimeBank }) {
  const quiet = player.hasFolded || player.isSittingOut;
  const state = player.isSittingOut ? 'Away' : player.hasFolded ? 'Folded' : player.isAllIn ? 'All in'
    : isTurn && usingTimeBank ? 'Time bank' : null;
  // On the wide table there is room to put the bet on the felt, a fifth of the way to the middle
  const felt = landscape && { left: `${(50 - place.left) * 0.2}cqw`, top: `${(52 - place.top) * 0.24}cqh` };

  return (
    <div role="group" aria-label={player.name} className="absolute z-10" style={{ left: `${place.left}%`, top: `${place.top}%` }}>
      <div className={cn('absolute left-0 top-0 -translate-x-1/2 flex flex-col items-center', landscape ? '-mt-[3.2em]' : '-mt-[2.6em]')}>
        <div className={cn('relative rounded-full', landscape ? 'size-[6.4em]' : 'size-[5.2em]')}>
          <div className={cn('size-full rounded-full overflow-hidden flex items-center justify-center bg-seat ring-1 ring-border-strong',
            isWinner && 'ring-2 ring-ember bg-surface-warm', quiet ? 'text-text-muted' : 'text-text')}>
            <span className="size-full flex items-center justify-center font-medium text-[max(13px,2em)]"><PlayerAvatar avatar={player.avatar} name={player.name} /></span>
          </div>
          {isTurn && <TurnRing deadline={deadline} timeoutSeconds={usingTimeBank ? player.timeBankMs / 1000 : timeoutSeconds} />}
          {isDealer && <Dealer className="absolute -top-1 -right-2" />}
          {blind && <Blind kind={blind} className="absolute -top-1 -left-2" />}
          {cards?.length > 0 && (
            <div className="absolute inset-0 flex items-center justify-center gap-1">
              {cards.map((c, i) => c && (
                <PokerCard key={i} card={c} className={landscape ? 'w-[4.6em]' : 'w-[4.2em]'}
                  highlighted={!!highlight?.has(cardKey(c))} dimmed={!!highlight && !highlight.has(cardKey(c))} />
              ))}
            </div>
          )}
          <AnimatePresence>
            {bet > 0 && !felt && <span key="bet" className="absolute left-1/2 -bottom-2 -translate-x-1/2"><Bet amount={bet} /></span>}
          </AnimatePresence>
        </div>
        <div className={cn('t-name mt-1.5 leading-tight font-medium flex items-baseline gap-1 max-w-[max(92px,9em)]', quiet ? 'text-text-muted' : 'text-text')}>
          <span className="truncate" title={player.name}>{player.name}</span>
          {player.isBot && <span className="t-note text-text-muted font-normal">bot</span>}
        </div>
        <div className="t-note leading-tight tabular-nums whitespace-nowrap text-text-muted">
          {state ? <span className={cn(!quiet && 'text-text')}>{state}</span> : formatChips(player.chips)}
        </div>
      </div>
      <AnimatePresence>
        {bet > 0 && felt && <span key="bet" className="absolute" style={felt}><Bet amount={bet} className="-translate-x-1/2 -translate-y-1/2 text-[max(14px,2em)]" /></span>}
      </AnimatePresence>
      {reaction && <ReactionBubble reaction={reaction} className="left-0 -translate-x-1/2 -top-[4.5em]" />}
    </div>
  );
}
