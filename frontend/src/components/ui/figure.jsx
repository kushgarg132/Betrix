import React from 'react';
import { cn, formatNet } from '@/lib/utils';

/** A number that matters. `net` is a result: signed, and quiet when it is a loss. */
export default function Figure({ value, net, className }) {
  return (
    <span className={cn('figure', net && value !== 0 && 'net', net && value <= 0 && 'text-text-muted', className)}>
      {net ? formatNet(value) : value.toLocaleString('en-US')}
    </span>
  );
}
