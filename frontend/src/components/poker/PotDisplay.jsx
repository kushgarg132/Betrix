import React from 'react';
import { formatChips } from '@/lib/utils';

/** What is in the middle, with side pots only when there really are some. */
export default function PotDisplay({ pot, pots }) {
  const everyone = new Set(pots?.flatMap((p) => p.eligiblePlayerIds ?? [])).size;
  const sidePots = (pots ?? []).slice(1).filter((p) => p.amount > 0 && (p.eligiblePlayerIds?.length ?? 0) < everyone);
  if (!pot) return null;

  return (
    <>
      <p className="figure text-[5.1em] in-data-[shape=landscape]:text-[8.4em] leading-none">{formatChips(pot)}</p>
      <p className="t-note text-text-muted mt-1">
        in the pot{sidePots.map((p, i) => <span key={i}>, side pot {formatChips(p.amount)}</span>)}
      </p>
    </>
  );
}
