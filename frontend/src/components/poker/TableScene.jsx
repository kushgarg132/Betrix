import React from 'react';
import PlayerSeat from './PlayerSeat';
import HeroCards from './HeroCards';
import CommunityCards from './CommunityCards';
import PotDisplay from './PotDisplay';
import ShowdownReveal from './ShowdownReveal';
import { potHeat } from '@/lib/potHeat';
import { seatLayout } from '@/lib/seatLayout';
import { showdownHighlight, winnerIds } from '@/lib/showdown';
import { cn } from '@/lib/utils';

/**
 * The lit table and everyone round it. Fills the box it is given (.table-space): positions are in %
 * of it and sizes in em, so nothing can slide under the action panel. `showdown` (null outside a
 * reveal) puts the result where the pot was, lifts the winning cards and turns the others' cards up.
 * `children` stands beside your cards.
 */
export default function TableScene({ game, heroIndex, hand, shown = {}, reactions = {}, showdown = null, onShowdownDone, orientation = 'portrait', children }) {
  const landscape = orientation === 'landscape';
  const players = game?.players || [];
  const seats = seatLayout(players.length, heroIndex, orientation);
  const highlight = showdownHighlight(showdown);
  const winners = winnerIds(showdown);
  const hero = players[heroIndex];
  const bet = (p) => game.currentBettingRound?.bets?.[p.id] ?? 0;
  const blind = (p) => (game.bigBlindUserId === p.username ? 'big' : game.smallBlindUserId === p.username ? 'small' : null);
  const lonely = game?.status === 'WAITING' && players.length < 2;

  return (
    <div className="table-box" data-shape={orientation}>
      <div className="table-rim" data-won={hero && winners.has(hero.id) ? '' : undefined} aria-hidden="true"
        style={{ '--heat': `${Math.round(180 * potHeat(game?.pot, game?.bigBlindAmount))}deg` }} />

      <div className={cn('absolute z-10 inset-x-[22%] flex flex-col items-center justify-end text-center pointer-events-none',
        landscape ? 'top-[18%] h-[20%]' : 'top-[32%] h-[20%]')}>
        {showdown ? <ShowdownReveal showdown={showdown} onDone={onShowdownDone} />
          : lonely ? (
            <>
              <p className="t-name text-text-muted">Your table code</p>
              <p className="figure text-[4.4em] in-data-[shape=landscape]:text-[7em] leading-tight tracking-wide">{game.code}</p>
            </>
          ) : <PotDisplay pot={game?.pot ?? 0} pots={game?.pots} />}
      </div>
      {!lonely && (
        <div className={cn('absolute left-1/2 -translate-x-1/2', landscape ? 'top-[40.5%] w-[46em]' : 'top-[54.5%] w-[28em]')}>
          <CommunityCards cards={game?.communityCards} highlight={highlight} />
        </div>
      )}

      {players.map((player, i) => seats[i] && (
        <PlayerSeat key={player.id} player={player} place={seats[i]} landscape={landscape}
          isTurn={game.currentPlayerIndex === i} isDealer={game.dealerPosition === i} blind={blind(player)}
          isWinner={winners.has(player.id)} bet={bet(player)} highlight={highlight} reaction={reactions[player.id]}
          cards={shown[player.id] ?? showdown?.game?.players?.find((p) => p.id === player.id)?.hand}
          deadline={game.currentPlayerActionDeadline} timeoutSeconds={game.playerActionTimeoutSeconds} usingTimeBank={game.usingTimeBank} />
      ))}

      {hero && (
        <HeroCards cards={shown[hero.id] ?? (hand?.length ? hand : showdown?.game?.players?.find((p) => p.id === hero.id)?.hand)}
          folded={hero.hasFolded} bet={bet(hero)} isDealer={game.dealerPosition === heroIndex} blind={blind(hero)}
          highlight={highlight} reaction={reactions[hero.id]}>
          {children}
        </HeroCards>
      )}
    </div>
  );
}
