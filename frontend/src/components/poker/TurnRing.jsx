import React, { useEffect, useState } from 'react';
import { turnProgress } from '@/lib/turnProgress';

/** Time left for whoever has to act, looked at four times a second; it stands still without a deadline. */
export function useTurnClock(deadline, timeoutSeconds) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline]);
  return turnProgress(deadline, timeoutSeconds, now);
}

/** Ring around the picture of whoever has to act. */
export default function TurnRing({ deadline, timeoutSeconds }) {
  const { fraction } = useTurnClock(deadline, timeoutSeconds);
  return (
    <svg viewBox="0 0 100 100" className="absolute -inset-[9%] size-[118%] -rotate-90 pointer-events-none" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-border-strong)" strokeWidth="5" />
      <circle cx="50" cy="50" r="47" fill="none" stroke="var(--color-ember)" strokeWidth="5" pathLength="1"
        strokeDasharray="1" strokeDashoffset={1 - fraction} style={{ transition: 'stroke-dashoffset 250ms linear' }} />
    </svg>
  );
}
