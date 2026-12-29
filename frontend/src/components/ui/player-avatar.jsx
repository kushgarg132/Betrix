import React from 'react';
import { Bird, Cat, Crown, Dog, Fish, Flame, Ghost, Rabbit, Rocket, Snail, Squirrel, Turtle } from 'lucide-react';
import { getPlayerInitials } from '@/lib/utils';

/** Guests pick one of these; the backend stores its number, counted from 1 (GuestProfile). */
export const GUEST_PICTURES = [Cat, Dog, Bird, Fish, Rabbit, Squirrel, Turtle, Snail, Crown, Rocket, Ghost, Flame];

/** What goes inside a round avatar: a guest's picture, a Google photo, or initials. */
export default function PlayerAvatar({ avatar, name }) {
  const Picture = GUEST_PICTURES[Number(avatar) - 1];
  if (Picture) return <Picture className="size-1/2" aria-hidden="true" />;
  if (avatar?.startsWith('https://')) {
    return <img src={avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />;
  }
  return <span>{getPlayerInitials(name)}</span>;
}
