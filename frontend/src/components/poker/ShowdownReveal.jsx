import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { describeResult } from '@/lib/showdown';

/** Who won, in the place of the pot. Goes away after three seconds, or when tapped. */
export default function ShowdownReveal({ showdown, heroId, onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 3000);
    return () => clearTimeout(id);
  }, [showdown, onDone]);

  const { names, amount, how, line } = describeResult(showdown, heroId);

  return (
    <motion.button type="button" onClick={onDone} aria-label={`${line}. Dismiss result`}
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: 'easeOut' }}
      className="pointer-events-auto cursor-pointer flex flex-col items-center max-w-full px-3">
      <span className="t-name font-medium leading-tight text-balance">{names}</span>
      <span className="figure text-[5.4em] in-data-[shape=landscape]:text-[7.4em] leading-none">{amount}</span>
      <span className="t-name font-medium mt-1">{how}</span>
    </motion.button>
  );
}
