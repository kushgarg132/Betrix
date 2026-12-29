import React, { useState } from 'react';
import { CombinedGraphQLErrors } from '@apollo/client';
import { Link } from 'react-router-dom';
import club from '@/assets/no-club.svg';
import night from '@/assets/no-night.svg';
import page from '@/assets/no-page.svg';
import table from '@/assets/no-table.svg';
import { Button } from './button';

const DRAWINGS = { club, night, page, table };

/** A line drawing of what is not there yet. */
export const Drawing = ({ name, className = 'w-54' }) => <img src={DRAWINGS[name]} alt="" className={className} />;

// The server answered, and the answer is no. Anything else is the connection or a fault on our side.
const refused = (error) => CombinedGraphQLErrors.is(error) && error.errors.every((e) => e.extensions?.classification !== 'INTERNAL_ERROR');

function TryAgain({ onRetry }) {
  const [busy, setBusy] = useState(false);
  const retry = () => { setBusy(true); onRetry().catch(() => {}).finally(() => setBusy(false)); };
  return <Button size="lg" disabled={busy} onClick={retry}>Try again</Button>;
}

/**
 * The whole page when what you came for is not here: a drawing, why, and the way out. With `error` and
 * `onRetry` it says so when the page only failed to load.
 */
export default function Empty({ drawing, title, text, children, error, onRetry }) {
  const failed = error && !refused(error);
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <Drawing name={drawing} className="w-60 mb-4" />
      <h1 className="font-display text-4xl">{failed ? 'Could not load this page' : title}</h1>
      <p className="text-text-muted max-w-xs">{failed ? 'Check your connection, then try again.' : text}</p>
      {failed ? <TryAgain onRetry={onRetry} /> : children}
      <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
    </div>
  );
}
