import React from 'react';
import PlayerAvatar from './player-avatar';

/** A picture and a name, with a quiet note such as "bot" or "you". */
export default function Person({ name, avatar, note }) {
  return (
    <span className="flex items-center gap-3 min-w-0 text-text text-sm">
      <span className="size-9 shrink-0 rounded-full overflow-hidden flex items-center justify-center bg-surface-elevated border border-border-strong">
        <PlayerAvatar avatar={avatar} name={name} />
      </span>
      <span className="truncate">{name}</span>
      {note && <span className="text-text-muted text-xs shrink-0">{note}</span>}
    </span>
  );
}
