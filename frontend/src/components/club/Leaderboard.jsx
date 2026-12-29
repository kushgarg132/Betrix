import React from 'react';
import Figure from '@/components/ui/figure';
import Person from '@/components/ui/person';
import { cn, formatNet } from '@/lib/utils';

/** Everyone's results on one scale: wins run right from the centre line, losses left. */
export default function Leaderboard({ rows }) {
  const top = Math.max(...rows.map((r) => Math.abs(r.net)));
  return (
    <ol className="border-t border-border">
      {rows.map((r) => (
        <li key={r.name + r.avatar} className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[14rem_minmax(0,1fr)_7rem] items-center gap-x-4 border-b border-border">
          <div className="py-3 max-md:pb-1.5">
            <Person name={r.name} isYou={r.isYou} avatar={r.avatar}
              detail={`${r.nights} ${r.nights === 1 ? 'night' : 'nights'}, best ${formatNet(r.bestNight)}`} />
          </div>
          <span aria-hidden="true" className="relative self-stretch min-h-5 max-md:order-last max-md:col-span-2 max-md:mb-3">
            <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
            {r.net !== 0 && (
              <span data-testid="bar" className={cn('absolute top-1/2 -translate-y-1/2 h-2.5', r.net > 0 ? 'bg-ember rounded-r-full' : 'bg-loss rounded-l-full')}
                style={{ [r.net > 0 ? 'left' : 'right']: '50%', width: `${(50 * Math.abs(r.net)) / top}%` }} />
            )}
          </span>
          <Figure net value={r.net} className="text-2xl lg:text-3xl leading-none text-right" />
        </li>
      ))}
    </ol>
  );
}
