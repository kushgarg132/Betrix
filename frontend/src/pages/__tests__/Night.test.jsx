import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import { NIGHT } from '@/graphql/queries';
import { PLAY_AGAIN } from '@/graphql/mutations';
import Night from '../Night';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ googleLogin: vi.fn() }) }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Google</button> }));

const row = (name, net, extra) => ({
  __typename: 'NightResult', name, avatar: '1', isBot: false, isYou: false, buyIns: 10000, chips: 10000 + net, net, handsPlayed: 9, handsWon: 2, ...extra,
});
const night = {
  __typename: 'Night', id: 'n1', clubId: null, startedAt: '2026-12-29T18:00:00Z', endedAt: '2026-12-29T20:05:00Z', hands: 41,
  smallBlindAmount: 50, bigBlindAmount: 100, biggestPot: 8200, biggestPotBy: 'Asha',
  bestHand: { __typename: 'HandResult', rank: 'FLUSH', highCards: ['ACE', 'TEN', 'NINE', 'FOUR', 'TWO'].map((rank) => ({ __typename: 'Card', rank, suit: 'SPADES' })) },
  bestHandBy: 'Ravi', canSaveAsClub: false,
  results: [row('Asha', 1850), row('Ravi', -1850, { isYou: true })],
};

function At() { const l = useLocation(); return <p>{l.pathname} sit: {String(l.state?.sit)}</p>; }

function open(mocks, user = { roles: ['GUEST'] }) {
  render(
    <MemoryRouter initialEntries={['/night/n1']}>
      <MockedProvider mocks={mocks}>
        <AuthContext.Provider value={{ isLoggedIn: true, user, login: vi.fn() }}>
          <Routes>
            <Route path="/night/:id" element={<Night />} />
            <Route path="*" element={<At />} />
          </Routes>
        </AuthContext.Provider>
      </MockedProvider>
    </MemoryRouter>
  );
}
const asked = (result) => ({ request: { query: NIGHT, variables: { id: 'n1' } }, ...result });

describe('Night', () => {
  it('tells you how you did, and everyone else', async () => {
    open([asked({ result: { data: { night } } })]);
    expect(await screen.findByRole('heading', { name: 'You lost 1,850' })).toBeInTheDocument();
    expect(screen.getByText('+1,850')).toBeInTheDocument();
    expect(screen.getByText(/2 h 5 min/)).toBeInTheDocument();
    expect(screen.getByText('Flush, ace high')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ace of spades' })).toBeInTheDocument();
    expect(screen.getByText(/biggest pot was 8,200, won by Asha/)).toBeInTheDocument();
  });

  it('lights the winner when no hand was shown', async () => {
    open([asked({ result: { data: { night: { ...night, bestHand: null, bestHandBy: null } } } })]);
    expect(await screen.findByText('won the night')).toBeInTheDocument();
    expect(screen.queryByText(/best hand/i)).not.toBeInTheDocument();
  });

  it('lights nobody when everyone broke even', async () => {
    open([asked({ result: { data: { night: { ...night, bestHand: null, bestHandBy: null, results: [row('Asha', 0), row('Ravi', 0, { isYou: true })] } } } })]);
    expect(await screen.findByRole('heading', { name: 'You broke even' })).toBeInTheDocument();
    expect(screen.queryByText('won the night')).not.toBeInTheDocument();
  });

  it('names no winner to someone who did not play when everyone broke even', async () => {
    open([asked({ result: { data: { night: { ...night, results: [row('Asha', 0), row('Ravi', 0)] } } } })]);
    expect(await screen.findByRole('heading', { name: 'Everyone broke even' })).toBeInTheDocument();
  });

  it('offers guests to keep their results, and only the host with an account a club', async () => {
    open([asked({ result: { data: { night } } })]);
    expect(await screen.findByText(/keep your results/i)).toBeInTheDocument();
    expect(screen.queryByText(/save this group/i)).not.toBeInTheDocument();
  });

  it('lets the host save the group', async () => {
    open([asked({ result: { data: { night: { ...night, canSaveAsClub: true } } } })], { roles: ['USER'] });
    expect(await screen.findByText(/save this group/i)).toBeInTheDocument();
    expect(screen.queryByText(/keep your results/i)).not.toBeInTheDocument();
  });

  it('seats you at the next table', async () => {
    open([asked({ result: { data: { night } } }), {
      request: { query: PLAY_AGAIN, variables: { nightId: 'n1' } },
      result: { data: { playAgain: { __typename: 'TablePreview', id: 'g2' } } },
    }]);
    await userEvent.click(await screen.findByRole('button', { name: /play again/i }));
    await waitFor(() => expect(screen.getByText('/game/g2 sit: true')).toBeInTheDocument());
  });

  it('says so when the connection failed, and tries again', async () => {
    open([asked({ error: new Error('Failed to fetch') }), asked({ result: { data: { night } } })]);
    expect(await screen.findByRole('heading', { name: 'Could not load this page' })).toBeInTheDocument();
    expect(screen.queryByText(/you cannot see this night/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'You lost 1,850' })).toBeInTheDocument();
  });

  it('explains a night that is not yours', async () => {
    open([asked({ result: { errors: [{ message: 'Access denied', extensions: { classification: 'FORBIDDEN' } }] } })]);
    expect(await screen.findByText(/you cannot see this night/i)).toBeInTheDocument();
  });
});
