import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ShowdownReveal from '../ShowdownReveal';

it('names the winner and the amount when everyone else folded', () => {
  render(<ShowdownReveal showdown={{ winners: [{ id: 'p1', name: 'Alice', lastWinAmount: 150 }], bestHand: null }} onDone={vi.fn()} />);
  expect(screen.getByRole('button')).toHaveTextContent('Alice wins');
  expect(screen.getByRole('button')).toHaveTextContent('150');
  expect(screen.getByRole('button')).toHaveTextContent('Everyone else folded');
});
