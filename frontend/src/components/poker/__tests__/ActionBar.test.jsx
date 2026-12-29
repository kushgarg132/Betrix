import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ActionBar from '../ActionBar';

// jsdom has no ResizeObserver, which the Radix slider needs
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const hero = { id: 'p1', username: 'alice', chips: 1000, hasFolded: false, isSittingOut: false };
const game = { id: 'g1', status: 'FLOP_BETTING', currentBet: 20, pot: 60, bigBlindAmount: 20,
  currentBettingRound: { bets: { p1: 0 } }, players: [hero], hostUsername: 'alice' };
const actions = () => ({ bet: vi.fn(), check: vi.fn(), fold: vi.fn(), sitOut: vi.fn(), sitIn: vi.fn(), startHand: vi.fn(), rebuy: vi.fn(), setAuto: vi.fn() });

describe('ActionBar', () => {
  it('lets the hero act on their turn', async () => {
    const a = actions();
    render(<ActionBar game={game} hero={hero} isMyTurn online actions={a} />);
    await userEvent.click(screen.getByRole('button', { name: /fold/i }));
    expect(a.fold).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /call 20/i })).toBeEnabled();
  });

  it('lets a winner nobody called show their cards', async () => {
    const a = { ...actions(), showCards: vi.fn() };
    render(<ActionBar game={{ ...game, status: 'WAITING' }} hero={hero} isMyTurn={false} online actions={a} mayShow />);
    await userEvent.click(screen.getByRole('button', { name: /show your cards/i }));
    expect(a.showCards).toHaveBeenCalled();
  });

  it('disables betting while offline', () => {
    render(<ActionBar game={game} hero={hero} isMyTurn online={false} actions={actions()} />);
    expect(screen.getByRole('button', { name: /fold/i })).toBeDisabled();
  });

  it('shows no betting buttons off-turn, only sit out', () => {
    render(<ActionBar game={game} hero={hero} isMyTurn={false} online actions={actions()} />);
    expect(screen.queryByRole('button', { name: /fold/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sit out/i })).toBeInTheDocument();
  });

  it('offers start hand and add bot while waiting', () => {
    render(<ActionBar game={{ ...game, status: 'WAITING', maxPlayers: 6, players: [hero, { id: 'p2' }] }} hero={hero}
      isMyTurn={false} online actions={actions()} />);
    expect(screen.getByRole('button', { name: /start hand/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /add bot/i })).toBeInTheDocument();
  });

  const bar = (g, h, a) => render(<ActionBar game={{ ...game, ...g }} hero={{ ...hero, ...h }} isMyTurn online actions={a} />);

  const raised = { currentBet: 200, minRaiseAmount: 100, currentBettingRound: { bets: { p1: 100 } } };

  it('raises to the shown total, sending only the chips still to be added', async () => {
    const a = actions();
    bar(raised, {}, a);
    expect(screen.getByRole('slider', { name: /raise to/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /raise to 300/i }));
    expect(a.bet).toHaveBeenCalledWith(200);
  });

  it('sets the amount with Half pot, Pot and All in, and sends nothing until you raise', async () => {
    const a = actions();
    bar(raised, {}, a);
    // the bet is 200, and after calling 100 there are 160 in the middle
    await userEvent.click(screen.getByRole('button', { name: 'Pot' }));
    expect(screen.getByRole('button', { name: /raise to 360/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Half pot' }));
    expect(screen.getByRole('button', { name: /raise to 300/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All in' }));
    expect(a.bet).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^all in 1,100/i }));
    expect(a.bet).toHaveBeenCalledWith(1000);
  });

  it('steps down from all in with the arrow keys when the stack is uneven', async () => {
    bar({ currentBet: 200, minRaiseAmount: 100, bigBlindAmount: 100, currentBettingRound: { bets: { p1: 0 } } }, { chips: 1070 }, actions());
    await userEvent.click(screen.getByRole('button', { name: 'All in' }));
    screen.getByRole('slider').focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('button', { name: /raise to 1,000/i })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: /^all in 1,070/i })).toBeInTheDocument();
  });

  it('forgets the amount when the bet to beat changes', async () => {
    const { rerender } = bar(raised, {}, actions());
    await userEvent.click(screen.getByRole('button', { name: 'All in' }));
    rerender(<ActionBar game={{ ...game, ...raised, currentBet: 400 }} hero={hero} isMyTurn online actions={actions()} />);
    expect(screen.getByRole('button', { name: /raise to 500/i })).toBeInTheDocument();
  });

  it('offers only all in when the least raise is everything you have', () => {
    bar({ ...raised, minRaiseAmount: 5000 }, {}, actions());
    expect(screen.getByRole('button', { name: /^all in 1,100/i })).toBeEnabled();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });

  it('takes R to the all in button when there is no amount to pick', async () => {
    const a = actions();
    bar({ ...raised, minRaiseAmount: 5000 }, {}, a);
    await userEvent.keyboard('r');
    expect(screen.getByRole('button', { name: /^all in 1,100/i })).toHaveFocus();
    expect(a.bet).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(a.bet).toHaveBeenCalledWith(1000);
  });

  it('says bet when nobody has', () => {
    bar({ currentBet: 0 }, {}, actions());
    expect(screen.getByRole('button', { name: /^bet 20/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^check/i })).toBeInTheDocument();
  });

  it('lets a short stack call all in, and offers no raise it cannot make', async () => {
    const a = actions();
    bar({ currentBet: 5000 }, {}, a);
    await userEvent.click(screen.getByRole('button', { name: /call all in 1,000/i }));
    expect(a.bet).toHaveBeenCalledWith(1000);
    expect(screen.queryByRole('button', { name: /raise|^all in/i })).not.toBeInTheDocument();
  });

  it('takes F, C and R from the keyboard, but not while someone types', async () => {
    const a = actions();
    render(<><input aria-label="chat" /><ActionBar game={{ ...game, ...raised }} hero={hero} isMyTurn online actions={a} /></>);
    await userEvent.type(screen.getByLabelText('chat'), 'fcr');
    expect(a.fold).not.toHaveBeenCalled();
    expect(a.bet).not.toHaveBeenCalled();
    screen.getByLabelText('chat').blur();
    await userEvent.keyboard('c');
    expect(a.bet).toHaveBeenLastCalledWith(100);
    await userEvent.keyboard('r');
    expect(screen.getByRole('slider')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(a.bet).toHaveBeenLastCalledWith(200);
    await userEvent.keyboard('f');
    expect(a.fold).toHaveBeenCalled();
  });

  it('names your hand and counts your chips', () => {
    render(<ActionBar game={{ ...game, communityCards: [{ rank: 'KING', suit: 'SPADES' }, { rank: 'TEN', suit: 'HEARTS' }, { rank: 'TWO', suit: 'CLUBS' }] }}
      hand={[{ rank: 'KING', suit: 'HEARTS' }, { rank: 'NINE', suit: 'CLUBS' }]} hero={{ ...hero, chips: 11850 }} isMyTurn online actions={actions()} />);
    expect(screen.getByText('Pair of kings')).toBeInTheDocument();
    expect(screen.getByText(/^you have 11,850/i)).toBeInTheDocument();
  });

  it('lets a player who sat out come back while the table waits', async () => {
    const a = actions();
    render(<ActionBar game={{ ...game, status: 'WAITING' }} hero={{ ...hero, isSittingOut: true }}
      isMyTurn={false} online actions={a} />);
    await userEvent.click(screen.getByRole('button', { name: /sit in/i }));
    expect(a.sitIn).toHaveBeenCalled();
  });

  const waiting = (h, g, a = actions(), plans) => render(<ActionBar isMyTurn={false} online actions={a}
    hero={{ ...hero, isActive: true, ...h }} game={{ ...game, ...g }} plans={plans} />);

  it('leaves starting the hand to the host', () => {
    waiting({}, { status: 'WAITING', hostUsername: 'bob', players: [hero, { id: 'p2', username: 'bob', name: 'Bob' }] });
    expect(screen.queryByRole('button', { name: /start hand/i })).not.toBeInTheDocument();
    expect(screen.getByText(/waiting for bob to start/i)).toBeInTheDocument();
  });

  it('lets the host go on after a pause, when the last thing heard was the end of a hand', () => {
    waiting({}, { status: 'ENDED', paused: true, players: [hero, { id: 'p2' }] });
    expect(screen.getByRole('button', { name: /start hand/i })).toBeEnabled();
  });

  it('sets the next move while others act, for the amount shown', async () => {
    const a = actions();
    waiting({}, {}, a);
    await userEvent.click(screen.getByRole('button', { name: 'Call 20' }));
    expect(a.setAuto).toHaveBeenCalledWith({ action: 'CALL', callAmount: 20 });
  });

  it('a second tap takes the choice back', async () => {
    const a = actions();
    waiting({}, {}, a, { autoAction: 'CHECK_FOLD', autoCallAmount: 0 });
    const chosen = screen.getByRole('button', { name: 'Check / Fold' });
    expect(chosen).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chosen);
    expect(a.setAuto).toHaveBeenCalledWith({ action: 'NONE' });
  });

  it('no longer shows a call as chosen after a raise', () => {
    waiting({}, { currentBet: 80 }, actions(), { autoAction: 'CALL', autoCallAmount: 20 });
    expect(screen.getByRole('button', { name: 'Call 80' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('has no next move to choose after folding', () => {
    waiting({ hasFolded: true, isActive: false });
    expect(screen.queryByRole('button', { name: /check/i })).not.toBeInTheDocument();
  });

  it('offers a rebuy when the big blind is out of reach', async () => {
    const a = actions();
    waiting({ chips: 0, isSittingOut: true }, { status: 'WAITING' }, a);
    await userEvent.click(screen.getByRole('button', { name: /rebuy 10,000/i }));
    expect(a.rebuy).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /sit in/i })).not.toBeInTheDocument();
  });

  it('does not offer a rebuy to someone all in', () => {
    waiting({ chips: 0, isAllIn: true });
    expect(screen.queryByRole('button', { name: /rebuy 10/i })).not.toBeInTheDocument();
  });
});
