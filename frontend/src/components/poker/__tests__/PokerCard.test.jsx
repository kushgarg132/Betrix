import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import PokerCard from '../PokerCard';

it('says which card it is, and nothing about one that is face down', () => {
  const { rerender } = render(<PokerCard card={{ rank: 'QUEEN', suit: 'SPADES' }} />);
  expect(screen.getByRole('img', { name: 'Queen of spades' })).toBeInTheDocument();
  rerender(<PokerCard card={{ rank: 'QUEEN', suit: 'SPADES' }} faceDown />);
  expect(screen.queryByRole('img', { name: /queen/i })).not.toBeInTheDocument();
  expect(screen.queryByText('Q')).not.toBeInTheDocument();
});
