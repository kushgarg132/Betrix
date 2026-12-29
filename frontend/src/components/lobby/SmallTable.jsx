import React from 'react';
import PlayerAvatar from '@/components/ui/player-avatar';
import { seatLayout } from '@/lib/seatLayout';

/** Who is sitting at a table, seen from the door. */
export default function SmallTable({ players, children }) {
  const seats = seatLayout(players.length, -1, 'landscape');
  return (
    <div className="relative w-full aspect-[8/5] mt-4">
      <div aria-hidden="true" className="absolute inset-x-[6%] top-[14%] h-[72%] rounded-[50%] border-2 border-loss bg-[radial-gradient(ellipse_at_50%_44%,#6b3a1e,#341a10_55%,#160c09)]" />
      <div className="absolute inset-x-[22%] top-[14%] h-[78%] flex flex-col items-center justify-center text-center">{children}</div>
      <ul aria-label="Players">
        {players.map((p, i) => (
          <li key={p.name} className="absolute w-20 -translate-x-1/2 -mt-6 flex flex-col items-center gap-1" style={{ left: `${seats[i].left}%`, top: `${seats[i].top + 6}%` }}>
            <span className="size-12 rounded-full overflow-hidden flex items-center justify-center bg-seat border border-border-strong"><PlayerAvatar avatar={p.avatar} name={p.name} /></span>
            <span className="max-w-full truncate text-xs">{p.name}{p.isBot && <span className="text-text-muted"> bot</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
