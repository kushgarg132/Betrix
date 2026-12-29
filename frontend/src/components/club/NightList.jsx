import React from 'react';
import { Link } from 'react-router-dom';
import { cn, formatNet } from '@/lib/utils';

export const nightDate = (night) =>
  new Date(night.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

/** Finished nights, each a link to its recap. */
export default function NightList({ nights }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {nights.map((n) => {
        const you = n.results.find((r) => r.isYou);
        const best = n.results[0];
        return (
          <li key={n.id}>
            <Link to={`/night/${n.id}`} className="flex items-center justify-between gap-4 min-h-14 py-2 text-sm hover:bg-surface-elevated">
              <span className="min-w-0">
                <span className="block text-text">{nightDate(n)}</span>
                <span className="block text-text-muted text-xs truncate">
                  {n.hands} {n.hands === 1 ? 'hand' : 'hands'}{best?.net > 0 && `, ${best.name} won most`}
                </span>
              </span>
              {you && (
                <span className={cn('font-mono tabular-nums', you.net > 0 ? 'text-success' : 'text-text-muted')}>
                  {formatNet(you.net)}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
