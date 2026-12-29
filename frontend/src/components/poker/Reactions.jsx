import React, { useEffect, useRef, useState } from 'react';
import { SmilePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { REACTION_LABEL } from '@/lib/reactions';

/** The server takes one reaction every two seconds. */
function useRest(onReact) {
  const [resting, setResting] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [resting, (reaction) => {
    onReact(reaction);
    setResting(true);
    timer.current = setTimeout(() => setResting(false), 2000);
  }];
}

/** The six quick reactions. */
export default function Reactions({ onReact }) {
  const [resting, react] = useRest(onReact);
  return (
    <div className="flex flex-wrap gap-1.5 *:grow *:basis-[30%]" role="group" aria-label="Quick reactions">
      {Object.entries(REACTION_LABEL).map(([reaction, label]) => (
        <Button key={reaction} variant="surface" className="px-1 font-medium" disabled={resting} onClick={() => react(reaction)}>{label}</Button>
      ))}
    </div>
  );
}

/** On a phone: a button beside your cards that opens the six over the near edge of the table. */
export function ReactButton({ onReact }) {
  const [open, setOpen] = useState(false);
  const [resting, react] = useRest(onReact);
  return (
    <>
      <Button variant="ghost" size="icon" aria-label="React" aria-expanded={open} disabled={resting} onClick={() => setOpen(!open)}><SmilePlus size={22} /></Button>
      {open && (
        <div className="absolute z-30 inset-x-3 bottom-0 mx-auto max-w-sm rounded-[var(--radius-lg)] bg-surface border border-border-strong p-2"
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <Reactions onReact={(reaction) => { react(reaction); setOpen(false); }} />
        </div>
      )}
    </>
  );
}
