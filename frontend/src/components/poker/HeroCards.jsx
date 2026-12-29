import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { cardKey } from '@/lib/showdown';
import PokerCard from './PokerCard';
import { Bet, Blind, Dealer, ReactionBubble } from './TableMarks';

/** Your own cards at the near edge of the table, with your bet and marks beside them. */
export default function HeroCards({ cards, folded, bet, isDealer, blind, highlight, reaction, children }) {
  return (
    <div className="absolute z-20 inset-x-0 bottom-[1.5%] flex items-end justify-center gap-[1.2em]">
      <div className="flex-1 flex flex-wrap items-center justify-end gap-2 self-center">
        {isDealer && <Dealer />}
        {blind && <Blind kind={blind} />}
        <AnimatePresence>{bet > 0 && <Bet key="bet" amount={bet} />}</AnimatePresence>
      </div>
      <div className="relative flex min-h-[4em]">
        {cards?.map((c, i) => (
          <div key={cardKey(c)} className={cn(i ? 'rotate-6 -ml-[0.4em]' : '-rotate-6', 'transition-opacity duration-300', folded && 'opacity-40')}>
            <PokerCard card={c} className="w-[11.6em] in-data-[shape=landscape]:w-[13.2em] rounded-[1.2em]" delay={0.1 * i}
              highlighted={!!highlight?.has(cardKey(c))} dimmed={!!highlight && !highlight.has(cardKey(c))} />
          </div>
        ))}
        {reaction && <ReactionBubble reaction={reaction} className="left-1/2 -translate-x-1/2 -top-9" />}
      </div>
      <div className="flex-1 self-center">{children}</div>
    </div>
  );
}
