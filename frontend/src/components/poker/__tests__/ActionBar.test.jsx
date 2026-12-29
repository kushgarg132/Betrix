import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ActionBar from '../ActionBar';

vi.mock('../AddBotButton', () => ({ default: () => <button type="button">Add bot</button> }));

// jsdom has no ResizeObserver, which the Radix slider needs
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const hero = { id: 'p1', chips: 1000, hasFolded: false, isSittingOut: false };
const game = { id: 'g1', status: 'FLOP_BETTING', currentBet: 20, pot: 60, bigBlindAmount: 20,
  currentBettingRound: { bets: { p1: 0 } }, players: [hero] };
const actions = () => ({ bet: vi.fn(), check: vi.fn(), fold: vi.fn(), sitOut: vi.fn(), sitIn: vi.fn(), startHand: vi.fn() });

describe('ActionBar', () => {
  it('lets the hero act on their turn', async () => {
    const a = actions();
    render(<ActionBar game={game} hero={hero} heroIndex={0} isMyTurn online actions={a} />);
    await userEvent.click(screen.getByRole('button', { name: /fold/i }));
    expect(a.fold).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /call 20/i })).toBeEnabled();
  });

  it('disables betting while offline', () => {
    render(<ActionBar game={game} hero={hero} heroIndex={0} isMyTurn online={false} actions={actions()} />);
    expect(screen.getByRole('button', { name: /fold/i })).toBeDisabled();
  });

  it('shows no betting buttons off-turn, only sit out', () => {
    render(<ActionBar game={game} hero={hero} heroIndex={0} isMyTurn={false} online actions={actions()} />);
    expect(screen.queryByRole('button', { name: /fold/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sit out/i })).toBeInTheDocument();
  });

  it('offers start hand and add bot while waiting', () => {
    render(<ActionBar game={{ ...game, status: 'WAITING', players: [hero, { id: 'p2' }] }} hero={hero} heroIndex={0}
      isMyTurn={false} online actions={actions()} />);
    expect(screen.getByRole('button', { name: /start hand/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /add bot/i })).toBeInTheDocument();
  });

  const bar = (g, h, a) => render(<ActionBar game={{ ...game, ...g }} hero={{ ...hero, ...h }} heroIndex={0} isMyTurn online actions={a} />);

  it('raises to the shown total, sending only the chips still to be added', async () => {
    const a = actions();
    bar({ currentBet: 200, minRaiseAmount: 100, currentBettingRound: { bets: { p1: 100 } } }, {}, a);
    await userEvent.click(screen.getByRole('button', { name: 'Raise' }));
    await userEvent.click(screen.getByRole('button', { name: /raise to 300/i }));
    expect(a.bet).toHaveBeenCalledWith(200);
  });

  it('goes all in with exactly the chips left', async () => {
    const a = actions();
    bar({ currentBet: 200, minRaiseAmount: 100, currentBettingRound: { bets: { p1: 100 } } }, {}, a);
    await userEvent.click(screen.getByRole('button', { name: 'Raise' }));
    await userEvent.click(screen.getByRole('button', { name: 'All In' }));
    await userEvent.click(screen.getByRole('button', { name: /^all in 1/i }));
    expect(a.bet).toHaveBeenCalledWith(1000);
  });

  it('lets a short stack call all in, and offers no raise it cannot make', async () => {
    const a = actions();
    bar({ currentBet: 5000 }, {}, a);
    await userEvent.click(screen.getByRole('button', { name: /call all in/i }));
    expect(a.bet).toHaveBeenCalledWith(1000);
    expect(screen.getByRole('button', { name: 'Raise' })).toBeDisabled();
  });

  it('offers bots off-turn while a seat is free', () => {
    render(<ActionBar game={{ ...game, maxPlayers: 6 }} hero={hero} heroIndex={0} isMyTurn={false} online actions={actions()} />);
    expect(screen.getByRole('button', { name: /add bot/i })).toBeInTheDocument();
  });

  it('lets a player who sat out come back while the table waits', async () => {
    const a = actions();
    render(<ActionBar game={{ ...game, status: 'WAITING' }} hero={{ ...hero, isSittingOut: true }} heroIndex={0}
      isMyTurn={false} online actions={a} />);
    await userEvent.click(screen.getByRole('button', { name: /sit in/i }));
    expect(a.sitIn).toHaveBeenCalled();
  });
});
