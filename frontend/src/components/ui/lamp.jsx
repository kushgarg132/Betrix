import React, { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * A lamp hanging over a lit table. Children stand in its light, sized in em (the box is 43em wide).
 * The cord runs up as far as it can, so the lamp may hang at any height.
 */
export default function Lamp({ children, className }) {
  const id = useId();
  return (
    <div className={cn('lamp', className)}>
      <svg viewBox="0 0 430 345" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#7a5330" /><stop offset="1" stopColor="#2b1710" /></linearGradient>
          <radialGradient id={`${id}t`} cy="0.45"><stop stopColor="#7d4220" /><stop offset="0.55" stopColor="#442213" /><stop offset="1" stopColor="#1b0f0a" /></radialGradient>
        </defs>
        <g className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-1000">
          <ellipse cx="215" cy="285" rx="215" ry="59" fill={`url(#${id}t)`} opacity="0.55" />
          <path d="M170 77 H260 L408 285 A193 53 0 0 1 22 285 Z" fill={`url(#${id}l)`} />
          <ellipse cx="215" cy="285" rx="193" ry="53" fill={`url(#${id}t)`} />
        </g>
        <path d="M215 37 V-900" stroke="#4a3227" strokeWidth="2.5" />
        <path d="M199 37 H231 L261 74 H169 Z" fill="#2b1a14" />
        <path d="M169 74 H261 V77 H169 Z" fill="#ffd9a0" />
      </svg>
      <div className="absolute inset-x-0 bottom-[17%] flex justify-center">{children}</div>
    </div>
  );
}
