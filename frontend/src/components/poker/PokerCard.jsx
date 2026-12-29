import React from 'react';
import { motion } from 'framer-motion';
import { cn, SUIT_SYMBOLS, RANK_DISPLAY, isSuitRed } from '@/lib/utils';

const SIZES = { none: '', xs: 'w-8 rounded-[4px]', sm: 'w-13 rounded-[7px]', md: 'w-21 rounded-[10px]', lg: 'w-[110px] lg:w-[132px] rounded-[13px]' };
const words = (text) => text[0] + text.slice(1).toLowerCase();

/**
 * A playing card. Everything on it scales with its width, so a caller may also set its own width.
 * `fan` puts the suit under the rank, where it still shows when the next card covers this one.
 */
export default function PokerCard({ card, faceDown = false, size = 'sm', fan = false, highlighted = false, dimmed = false, delay = 0, className }) {
  const hidden = faceDown || !card;
  return (
    <motion.div
      role={hidden ? undefined : 'img'}
      aria-label={hidden ? undefined : `${words(card.rank)} of ${card.suit.toLowerCase()}`}
      aria-hidden={hidden || undefined}
      initial={{ opacity: 0, y: -40 }}
      animate={{ opacity: 1, y: highlighted ? -8 : 0 }}
      transition={{ duration: 0.25, delay, ease: 'easeOut' }}
      className={cn(
        '@container relative aspect-[5/7] shrink-0 select-none transition-[filter] duration-300 shadow-[0_10px_16px_-6px_rgb(0_0_0/0.65)]',
        SIZES[size],
        hidden ? 'bg-[#3a2015] ring-1 ring-inset ring-border-strong' : 'bg-card-face',
        !hidden && (isSuitRed(card.suit) ? 'text-card-red' : 'text-card-black'),
        highlighted && 'ring-2 ring-ember',
        dimmed && 'brightness-50',
        className,
      )}
    >
      {!hidden && (
        <span aria-hidden="true" className="absolute inset-0 flex flex-col justify-between p-[10%] leading-none">
          <span className={cn('text-[length:50cqw] lining-nums tracking-[-0.04em]', size === 'xs' ? 'font-semibold' : 'font-display')}>{RANK_DISPLAY[card.rank] || card.rank}</span>
          <span className={cn('font-[Georgia,serif] text-[length:50cqw]', !fan && 'self-end')}>{SUIT_SYMBOLS[card.suit]}{'\uFE0E'}</span>
        </span>
      )}
    </motion.div>
  );
}
