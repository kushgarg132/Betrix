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
export default function PlayerSeat({ player, place, shape, isTurn, isDealer, isWinner, blind, cards, bet, highlight, reaction, deadline, timeoutSeconds, usingTimeBank }) {
  const landscape = shape === 'landscape';
  const short = shape === 'short';
  const quiet = player.hasFolded || player.isSittingOut;
  const state = player.isSittingOut ? 'Away' : player.hasFolded ? 'Folded' : player.isAllIn ? 'All in'
    : isTurn && usingTimeBank ? 'Time bank' : null;
  // On the wide table there is room to put the bet on the felt, a fifth of the way to the middle
  const felt = landscape && { left: `${(50 - place.left) * 0.2}cqw`, top: `${(52 - place.top) * 0.24}cqh` };

  // On an upright phone the two seats above the side ones lean their bets inwards, and marks sit on the
  // outer side, so nothing covers the neighbour's picture
  const side = Math.sign(Math.round(place.left - 50));
  const off = Math.abs(place.left - 50);
  const nudge = off < 33 ? -8 * side : 0;
  // Names get the room their place leaves: most at the top, least where two neighbours are close
  const room = off < 5 ? '36cqw' : off < 23 ? '32cqw' : off < 33 ? '26cqw' : '24cqw';
  const outer = !short && !landscape && side && (side < 0 ? '-left-2' : '-right-2');

  const marker = (where, style) => <AnimatePresence>{bet > 0 && <span key="bet" className={cn('absolute', where)} style={style}><Bet amount={bet} brief={!short} /></span>}</AnimatePresence>;

  return (
    <div role="group" aria-label={player.name} className="absolute z-10" style={{ left: `${place.left}%`, top: `${place.top}%` }}>
      <div className={cn('absolute left-0 top-0 -translate-x-1/2 flex items-center', short ? 'gap-2.5 -translate-y-1/2' : 'flex-col', !short && (landscape ? '-mt-[3.2em]' : '-mt-[2.6em]'))}>
        <div className={cn('relative rounded-full', landscape ? 'size-[6.4em]' : short ? 'size-[3.6em] shrink-0' : 'size-[5.2em]')}>
          <div className={cn('size-full rounded-full overflow-hidden flex items-center justify-center bg-seat ring-1 ring-border-strong',
            isWinner && 'ring-2 ring-ember bg-surface-warm', cards?.length > 0 && 'opacity-0', quiet ? 'text-text-muted' : 'text-text')}>
            <span className="size-full flex items-center justify-center font-medium text-[max(13px,2em)]"><PlayerAvatar avatar={player.avatar} name={player.name} /></span>
          </div>
          {isTurn && <TurnRing deadline={deadline} timeoutSeconds={usingTimeBank ? player.timeBankMs / 1000 : timeoutSeconds} />}
          {isDealer && !cards?.length && <Dealer className={cn('absolute -top-1', outer || '-right-2')} />}
          {blind && !cards?.length && <Blind kind={blind} className={cn('absolute -top-1', outer || '-left-2')} />}
          {cards?.length > 0 && (
            <div className={cn('absolute inset-0 flex items-center gap-1', short ? 'justify-end' : 'justify-center')}>
              {cards.map((c, i) => c && (
                <PokerCard key={i} card={c} className={landscape ? 'w-[4.6em]' : short ? 'w-[3em]' : 'w-[4.2em]'}
                  highlighted={!!highlight?.has(cardKey(c))} dimmed={!!highlight && !highlight.has(cardKey(c))} />
              ))}
            </div>
          )}
        </div>
        <div className={short ? 'relative shrink-0' : 'contents'} style={short ? { width: `calc(${place.step}cqw - 3.6em - 1.5rem)` } : undefined}>
        <div className={cn('t-name leading-tight font-medium flex items-baseline gap-1 w-max', !short && 'mt-1.5', landscape ? 'max-w-[max(96px,9em)]' : short && 'max-w-full', quiet ? 'text-text-muted' : 'text-text')}
          style={short || landscape ? undefined : { maxWidth: room }}>
          <span className={(off < 23 && !short) || landscape ? 'truncate' : cn('line-clamp-2 break-words', !short && 'text-center')} title={player.name}>{player.name}</span>
          {player.isBot && <span className="text-xs text-text-muted font-normal">bot</span>}
        </div>
        <div className="t-note leading-tight tabular-nums whitespace-nowrap text-text-muted">
          {state ? <span className={cn(!quiet && 'text-text')}>{state}</span> : formatChips(player.chips)}
        </div>
        {short && marker('-left-1 top-full mt-0.5')}
        </div>
        {!short && !landscape && marker('left-1/2 top-full mt-1 -translate-x-1/2', { marginLeft: nudge })}
      </div>
      <AnimatePresence>
        {bet > 0 && felt && <span key="bet" className="absolute" style={felt}><Bet amount={bet} className="-translate-x-1/2 -translate-y-1/2 text-[max(14px,2em)]" /></span>}
      </AnimatePresence>
      {reaction && <ReactionBubble reaction={reaction} className="left-0 -translate-x-1/2 -top-[4.5em]" />}
    </div>
  );
}
