import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { formatChips } from '@/lib/utils';
import { describeHand } from '@/lib/handName';

/** Who won, in the place of the pot. Goes away after three seconds, or when tapped. */
export default function ShowdownReveal({ showdown, heroId, onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 3000);
    return () => clearTimeout(id);
  }, [showdown, onDone]);

  const winners = showdown.winners || [];
  const amount = formatChips(winners.reduce((sum, w) => sum + (w.lastWinAmount || 0), 0));
  const names = `${winners.map((w) => (w.id === heroId ? 'You' : w.name)).join(' and ') || 'Nobody'} ${winners.length > 1 ? 'split' : winners[0]?.id === heroId ? 'win' : 'wins'}`;
  const how = showdown.bestHand ? describeHand(showdown.bestHand) : 'Everyone else folded';

  return (
    <motion.button type="button" onClick={onDone} aria-label={`${names} ${amount}. ${how}. Dismiss result`}
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }}
      className="pointer-events-auto cursor-pointer flex flex-col items-center max-w-full px-3">
      <span className="t-name font-medium">{names}</span>
      <span className="figure text-[5.4em] in-data-[shape=landscape]:text-[7.4em] leading-none">{amount}</span>
      <span className="t-name font-medium mt-1">{how}</span>
      <span aria-live="polite" className="sr-only">{names} {amount}</span>
    </motion.button>
  );
}
