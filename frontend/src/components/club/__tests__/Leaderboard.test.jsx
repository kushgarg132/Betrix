import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Leaderboard from '../Leaderboard';

const row = (name, net, extra) => ({ name, avatar: null, isYou: false, nights: 3, net, bestNight: 500, ...extra });

describe('Leaderboard', () => {
  it('draws wins to the right and losses to the left, the largest filling its half', () => {
    render(<Leaderboard rows={[row('Asha', 2000), row('Ravi', -4000)]} />);
    const [win, loss] = screen.getAllByTestId('bar');
    expect(win).toHaveStyle({ left: '50%', width: '25%' });
    expect(loss).toHaveStyle({ right: '50%', width: '50%' });
  });

  it('says it in words and signs too', () => {
    render(<Leaderboard rows={[row('Asha', 2000), row('Kush', -4000, { isYou: true, nights: 1 })]} />);
    expect(screen.getByText('+2,000')).toBeInTheDocument();
    expect(screen.getByText('−4,000')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByText('1 night, best +500')).toBeInTheDocument();
  });

  it('draws no bars when everyone broke even', () => {
    render(<Leaderboard rows={[row('Asha', 0), row('Ravi', 0)]} />);
    expect(screen.queryByTestId('bar')).not.toBeInTheDocument();
  });
});
