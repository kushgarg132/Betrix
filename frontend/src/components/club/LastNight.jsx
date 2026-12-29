import React from 'react';
import { Link } from 'react-router-dom';
import Figure from '@/components/ui/figure';
import { nightDate } from './NightList';
import { cn } from '@/lib/utils';

/** How your last night ended: the results as bars, longest for the biggest win or loss. */
export default function LastNight({ night, club }) {
  const top = Math.max(1, ...night.results.map((r) => Math.abs(r.net)));
  return (
    <section className="lg:flex lg:gap-12">
      <div className="lg:w-60 shrink-0">
        <h2 className="font-display text-2xl text-text">{club?.name ?? 'Your last night'}</h2>
        <p className="text-text-muted text-sm mt-1">{nightDate(night)}, {night.hands} {night.hands === 1 ? 'hand' : 'hands'}</p>
        <div className="flex gap-6 mt-1">
          <Link to={`/night/${night.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 decoration-border-strong hover:decoration-text">See the night</Link>
          {club && <Link to={`/club/${club.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 decoration-border-strong hover:decoration-text">Open the club</Link>}
        </div>
      </div>
      <ol className="flex-1 mt-3 lg:mt-1 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] lg:gap-x-10 lg:gap-y-6">
        {night.results.map((r) => (
          <li key={r.name} className="grid grid-cols-[5.5rem_1fr_auto] lg:grid-cols-[1fr_auto] items-center lg:items-end lg:content-start gap-x-3 lg:gap-y-3 min-h-10 lg:min-h-0">
            <span className="truncate text-sm">{r.isYou ? 'You' : r.name}</span>
            <span className="lg:order-last lg:col-span-2 h-1.5 lg:h-2" aria-hidden="true">
              <span className={cn('block h-full rounded-full', r.net > 0 ? 'bg-ember' : 'bg-loss')} style={{ width: `${(100 * Math.abs(r.net)) / top}%` }} />
            </span>
            <Figure net value={r.net} className="text-lg lg:text-2xl leading-none text-right" />
          </li>
        ))}
      </ol>
    </section>
  );
}
