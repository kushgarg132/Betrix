import React from 'react';
import PokerCard from './PokerCard';
import { cardKey } from '@/lib/showdown';

/** The board: five places, filled as the streets come. */
export default function CommunityCards({ cards = [], highlight = null }) {
  return (
    <div className="flex justify-center gap-[2%] w-full" role="group" aria-label="Board">
      {Array.from({ length: 5 }, (_, i) => {
        const card = cards[i];
        return card ? (
          <PokerCard key={cardKey(card)} card={card} className="w-[18.4%]" delay={i < 3 ? i * 0.08 : 0}
            highlighted={!!highlight?.has(cardKey(card))} dimmed={!!highlight && !highlight.has(cardKey(card))} />
        ) : (
          <span key={i} aria-hidden="true" className="w-[18.4%] aspect-[5/7] shrink-0 rounded-[7px] ring-1 ring-inset ring-border-strong" />
        );
      })}
    </div>
  );
}
