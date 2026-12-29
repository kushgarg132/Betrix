import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import Figure from '@/components/ui/figure';

export const nightDate = (night) =>
  new Date(night.startedAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

const FIRST = 6;

/** Finished nights, each a link to its recap. The older ones wait behind a button. */
export default function NightList({ nights }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="border-t border-border">
        {(all ? nights : nights.slice(0, FIRST)).map((n) => {
          const you = n.results.find((r) => r.isYou);
          const best = n.results[0];
          return (
            <li key={n.id} className="border-b border-border">
              <Link to={`/night/${n.id}`} className="group flex items-center justify-between gap-4 min-h-17 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] underline underline-offset-4 decoration-transparent group-hover:decoration-border-strong">{nightDate(n)}</span>
                  <span className="block text-text-muted text-[0.8125rem] truncate">
                    {n.hands} {n.hands === 1 ? 'hand' : 'hands'}{best?.net > 0 && `, ${best.isYou ? 'you' : best.name} won most`}
                  </span>
                </span>
                {you && <Figure net value={you.net} className="text-2xl leading-none" />}
              </Link>
            </li>
          );
        })}
      </ul>
      {!all && nights.length > FIRST && <Button variant="ghost" className="mt-2 -ml-5" onClick={() => setAll(true)}>Show all {nights.length} nights</Button>}
    </>
  );
}
