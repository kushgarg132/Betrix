import React from 'react';
import PlayerAvatar from './player-avatar';

/** A picture and a name, with a quiet note such as "bot", and a quiet second line. */
export default function Person({ name, avatar, isYou, note, detail }) {
  return (
    <span className="flex items-center gap-3 min-w-0">
      <span className="size-10 shrink-0 rounded-full overflow-hidden flex items-center justify-center text-sm bg-seat border border-border-strong">
        <PlayerAvatar avatar={avatar} name={name} />
      </span>
      <span className="min-w-0">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[0.9375rem]">{isYou ? 'You' : name}</span>
          {note && <span className="text-text-muted text-xs shrink-0">{note}</span>}
        </span>
        {detail && <span className="block text-text-muted text-[0.8125rem] leading-snug">{detail}</span>}
      </span>
    </span>
  );
}
