import React from 'react';
import { Link } from 'react-router-dom';
import club from '@/assets/no-club.svg';
import night from '@/assets/no-night.svg';
import page from '@/assets/no-page.svg';
import table from '@/assets/no-table.svg';

const DRAWINGS = { club, night, page, table };

/** A line drawing of what is not there yet. */
export const Drawing = ({ name, className = 'w-54' }) => <img src={DRAWINGS[name]} alt="" className={className} />;

/** The whole page when what you came for is not here: a drawing, why, and the way out. */
export default function Empty({ drawing, title, text, children }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <Drawing name={drawing} className="w-60 mb-4" />
      <h1 className="font-display text-4xl">{title}</h1>
      <p className="text-text-muted max-w-xs">{text}</p>
      {children}
      <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
    </div>
  );
}
