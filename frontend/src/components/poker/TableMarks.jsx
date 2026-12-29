import React from 'react';
import { motion } from 'framer-motion';
import { cn, formatChips } from '@/lib/utils';
import { REACTION_LABEL } from '@/lib/reactions';

/** The chips someone has in front of them on this street. `brief` where a six-figure bet does not fit in full. */
export function Bet({ amount, brief, className }) {
  return (
    <motion.span aria-label={`Bet ${formatChips(amount)}`} role="img"
      initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.3 }}
      className={cn('t-note flex items-center gap-1.5 whitespace-nowrap rounded-full bg-background/85 pl-1 pr-2.5 py-0.5 text-text pointer-events-none', className)}>
      <span className="size-3.5 rounded-full bg-ember border-[3px] border-dashed border-text" />
      <span className="figure">{brief && amount >= 100_000 && amount < 1_000_000 ? `${Math.floor(amount / 1000)}K` : formatChips(amount)}</span>
    </motion.span>
  );
}

export function Dealer({ className }) {
  return (
    <span role="img" aria-label="Dealer" title="Dealer"
      className={cn('size-5 rounded-full bg-card-face text-card-black text-xs font-semibold flex items-center justify-center', className)}>D</span>
  );
}

const BLINDS = { small: ['SB', 'Small blind'], big: ['BB', 'Big blind'] };
export function Blind({ kind, className }) {
  const [short, label] = BLINDS[kind];
  return (
    <span role="img" aria-label={label} title={label}
      className={cn('h-5 min-w-5 px-1 rounded-full bg-seat ring-1 ring-border-strong text-text text-xs font-semibold flex items-center justify-center', className)}>{short}</span>
  );
}

export function ReactionBubble({ reaction, className }) {
  return (
    <motion.span key={reaction.n}
      initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 3, times: [0, 0.08, 0.85, 1] }}
      className={cn('absolute z-20 whitespace-nowrap rounded-full bg-text text-background text-sm font-semibold px-3 py-1 pointer-events-none', className)}>
      {REACTION_LABEL[reaction.reaction]}
    </motion.span>
  );
}
