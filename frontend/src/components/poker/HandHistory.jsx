import React, { useRef, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { HANDS } from '@/graphql/queries';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { HAND_RANK_LABEL } from '@/lib/showdown';
import { RANK_DISPLAY, SUIT_SYMBOLS, cn, isSuitRed } from '@/lib/utils';

const PAGE = 20; // what the server sends at a time
const STREETS = [['PRE_FLOP', 'Before the flop', 0], ['FLOP', 'Flop', 3], ['TURN', 'Turn', 4], ['RIVER', 'River', 5]];
const chips = (n) => n.toLocaleString('en-US');
const DID = {
  SMALL_BLIND: (n) => `posts ${chips(n)}`, BIG_BLIND: (n) => `posts ${chips(n)}`, CHECK: () => 'checks', FOLD: () => 'folds',
  CALL: (n) => `calls ${chips(n)}`, RAISE: (n) => `raises to ${chips(n)}`, ALL_IN: (n) => `goes all in for ${chips(n)}`,
};

function Cards({ cards }) {
  return (
    <span className="inline-flex gap-1">
      {cards.map((c) => (
        <span key={c.rank + c.suit} className={cn('rounded bg-card-face px-1.5 py-0.5 text-xs font-bold tabular-nums', isSuitRed(c.suit) ? 'text-card-red' : 'text-card-black')}>
          {RANK_DISPLAY[c.rank] || c.rank}{SUIT_SYMBOLS[c.suit]}
        </span>
      ))}
    </span>
  );
}

function HandRow({ hand }) {
  const winners = hand.players.filter((p) => p.won > 0);
  const you = hand.players.find((p) => p.isYou);
  return (
    <details className="group">
      <summary className="flex items-center justify-between gap-3 min-h-12 py-2 cursor-pointer list-none text-sm focus-visible:outline-2 focus-visible:outline-text">
        <span className="min-w-0">
          <span className="block text-text">Hand {hand.number}</span>
          <span className="block text-text-muted text-xs truncate">
            {winners.map((w) => w.name).join(' and ')} won {chips(winners.reduce((sum, w) => sum + w.won, 0))}
          </span>
        </span>
        {you && <Cards cards={you.cards} />}
      </summary>
      <div className="pb-4 space-y-3 text-xs text-text-muted">
        {STREETS.map(([street, label, size]) => {
          const actions = hand.actions.filter((a) => a.street === street);
          if (street === 'PRE_FLOP' ? !actions.length : hand.board.length < size) return null;
          return (
            <div key={street} className="space-y-1">
              <p className="flex items-center gap-2 text-text">{label} {size > 0 && <Cards cards={hand.board.slice(size === 3 ? 0 : size - 1, size)} />}</p>
              {actions.map((a, i) => <p key={i}>{a.name} {DID[a.action]?.(a.amount) ?? a.action}</p>)}
            </div>
          );
        })}
        <ul className="space-y-1.5" aria-label="Cards">
          {hand.players.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-2">
              <span className="text-text truncate">{p.name}{p.rank && <span className="text-text-muted">, {HAND_RANK_LABEL[p.rank]}</span>}</span>
              {p.cards.length ? <Cards cards={p.cards} /> : <span>{p.folded ? 'Folded, ' : ''}cards not shown</span>}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

/** Every hand of a night, newest first. `live` keeps looking for new ones while the table plays. */
export default function HandHistory({ gameId, live }) {
  const { data, loading, error, fetchMore } = useQuery(HANDS, {
    variables: { gameId, before: null }, fetchPolicy: 'network-only', pollInterval: live ? 10000 : 0,
  });
  const seen = useRef(new Map()); // by number: polling moves the first page along, and what falls off it must stay
  const [lastPage, setLastPage] = useState(null);

  if (error) return <p className="text-text-muted text-sm py-4">Could not load the hands. {error.message}</p>;
  if (!data) return loading ? <Skeleton className="h-40 w-full mt-3" aria-busy="true" /> : null;

  data.hands.forEach((h) => seen.current.set(h.number, h));
  const hands = [...seen.current.values()].sort((a, b) => b.number - a.number);
  if (!hands.length) return <p className="text-text-muted text-xs text-center mt-6">Finished hands appear here</p>;

  const more = async () => {
    const { data: next } = await fetchMore({
      variables: { gameId, before: hands.at(-1).number }, updateQuery: (previous) => previous,
    });
    next.hands.forEach((h) => seen.current.set(h.number, h));
    setLastPage(next.hands);
  };

  return (
    <>
      <div className="divide-y divide-border">{hands.map((h) => <HandRow key={h.number} hand={h} />)}</div>
      {(lastPage ?? data.hands).length === PAGE && <Button variant="ghost" className="w-full" onClick={more}>Earlier hands</Button>}
    </>
  );
}
