import React, { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import { GET_GAMES, MY_CLUBS, MY_NIGHTS } from '@/graphql/queries';
import { CREATE_GAME } from '@/graphql/mutations';
import { takeRedirectToken } from '@/lib/googleRedirect';
import Home from '../Home';

const guestLogin = vi.fn();
const googleLogin = vi.fn();
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ guestLogin, googleLogin }) }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Continue with Google</button> }));
vi.mock('@/lib/googleRedirect', () => ({ takeRedirectToken: vi.fn() }));

const always = Number.POSITIVE_INFINITY;
const games = (list = []) => ({ request: { query: GET_GAMES }, result: { data: { games: list } }, maxUsageCount: always });
const game = { __typename: 'Game', id: 'g1', status: 'WAITING', playerCount: 2, maxPlayers: 6, smallBlindAmount: 25, bigBlindAmount: 50, pot: 0, createdAt: null, isYourGame: false };
const table = {
  __typename: 'TablePreview', id: 't1', code: 'ABC234', hostName: 'Asha', smallBlindAmount: 50, bigBlindAmount: 100,
  playerCount: 1, maxPlayers: 6, isYourGame: false, players: [{ __typename: 'TableGuest', name: 'Asha', avatar: '3', isBot: false }],
};
const clubs = (liveTables = []) => ({
  request: { query: MY_CLUBS }, maxUsageCount: always,
  result: { data: { myClubs: [{ __typename: 'Club', id: 'c1', name: 'Thursday Club', joinCode: 'JOIN2345', isOwner: true, members: [], liveTables }] } },
});
const result = (name, net, isYou = false) => ({ __typename: 'NightResult', name, avatar: null, isBot: false, isYou, buyIns: 10000, chips: 10000 + net, net, handsPlayed: 9, handsWon: 3 });
const nights = (list = []) => ({ request: { query: MY_NIGHTS }, result: { data: { myNights: list } }, maxUsageCount: always });
const night = {
  __typename: 'Night', id: 'n1', clubId: 'c1', startedAt: '2026-12-24T18:00:00Z', endedAt: '2026-12-24T21:00:00Z', hands: 86,
  smallBlindAmount: 50, bigBlindAmount: 100, biggestPot: 4000, biggestPotBy: 'Asha', bestHand: null, bestHandBy: null, canSaveAsClub: false,
  results: [result('Asha', 6200), result('Kush', 1850, true), result('Dev', -2400), result('Ravi', -5650)],
};
const created = (result) => ({
  request: { query: CREATE_GAME, variables: { input: { smallBlindAmount: 50, bigBlindAmount: 100, publicTable: false } } }, ...result,
});
const newGame = { result: { data: { createGame: {
  __typename: 'Game', id: 'new1', players: [], communityCards: [], pot: 0, pots: [], status: 'WAITING', currentBettingRound: null,
  dealerPosition: 0, currentPlayerIndex: 0, currentBet: 0, smallBlindAmount: 50, bigBlindAmount: 100, smallBlindUserId: null,
  bigBlindUserId: null, lastActions: null, playerActionTimeoutSeconds: 30, currentPlayerActionDeadline: null, maxPlayers: 6,
  playerCount: 0, isGameFull: false, createdAt: null, updatedAt: null,
} } } };

const Where = ({ what }) => <p>{what}, sit: {String(useLocation().state?.sit)}</p>;

function Session({ start, login, children }) {
  const [user, setUser] = useState(start);
  return (
    <AuthContext.Provider value={{ user, isLoggedIn: !!user, login: async (token) => { login?.(token); setUser({ name: 'Asha', roles: ['GUEST'] }); } }}>
      {children}
    </AuthContext.Provider>
  );
}

function renderHome({ user = null, login, mocks = [games(), nights(), clubs()] } = {}) {
  return render(
    <MemoryRouter>
      <MockedProvider mocks={mocks}>
        <Session start={user} login={login}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/game/:id" element={<Where what="At the table" />} />
            <Route path="/t/:code" element={<Where what="Invite" />} />
          </Routes>
        </Session>
      </MockedProvider>
    </MemoryRouter>
  );
}
const member = { name: 'Kush', roles: ['USER'] };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  guestLogin.mockReset(); googleLogin.mockReset(); takeRedirectToken.mockReset();
  window.location.hash = '';
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
});

describe('Home, signed out', () => {
  it('needs a name before you can start a night', async () => {
    renderHome();
    expect(screen.getByRole('button', { name: 'Start a night' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Table code')).toBeInTheDocument();
  });

  it('signs you in as a guest, then asks for the blinds', async () => {
    guestLogin.mockResolvedValueOnce({ token: 'jwt-1' });
    const login = vi.fn();
    renderHome({ login });
    await userEvent.type(screen.getByLabelText(/your name/i), 'Asha');
    await userEvent.click(screen.getByRole('radio', { name: /picture 3/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Start a night' }));

    expect(await screen.findByRole('button', { name: 'Open the table' })).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('jwt-1');
    expect(guestLogin).toHaveBeenLastCalledWith('Asha', '3');
  });

  it('starts the night you asked for, not an invite you opened earlier', async () => {
    guestLogin.mockResolvedValueOnce({ token: 'jwt-1' });
    sessionStorage.setItem('invite', '/t/ABC234');
    renderHome();
    await userEvent.type(screen.getByLabelText(/your name/i), 'Asha');
    await userEvent.click(screen.getByRole('button', { name: 'Start a night' }));
    expect(await screen.findByRole('button', { name: 'Open the table' })).toBeInTheDocument();
    expect(sessionStorage.getItem('invite')).toBeNull();
  });

  it('shows why a sign-in failed', async () => {
    guestLogin.mockRejectedValueOnce(new Error('Guest login failed.'));
    renderHome();
    await userEvent.type(screen.getByLabelText(/your name/i), 'Asha');
    await userEvent.click(screen.getByRole('button', { name: 'Start a night' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Guest login failed.');
  });
});

describe('Home, signed in', () => {
  it('opens a 50/100 table in two presses, also when the list of tables fails to load', async () => {
    renderHome({ user: member, mocks: [{ request: { query: GET_GAMES }, error: new Error('offline'), maxUsageCount: always }, nights(), clubs(), created(newGame)] });
    await userEvent.click(screen.getByRole('button', { name: 'Start a night' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open the table' }));
    expect(await screen.findByText('At the table, sit: true')).toBeInTheDocument();
  });

  it('says why a table could not be opened', async () => {
    renderHome({ user: member, mocks: [games(), nights(), clubs(), created({ error: new Error('Too many tables') })] });
    await userEvent.click(screen.getByRole('button', { name: 'Start a night' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open the table' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many tables');
  });

  it('puts a club table that is being played first', async () => {
    renderHome({ user: member, mocks: [games([{ ...game, id: 't1' }, game]), nights([night]), clubs([table])] });
    const live = await screen.findByText(/Asha.s table is open/);
    const open = await screen.findByRole('heading', { name: 'Open tables' });
    expect(live.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('25/50')).toBeInTheDocument();
    expect(within(open.closest('section')).getAllByRole('listitem')).toHaveLength(1); // the club table is not listed twice
    await userEvent.click(screen.getAllByRole('button', { name: 'Join' })[1]);
    expect(await screen.findByText('At the table, sit: true')).toBeInTheDocument();
  });

  it('shows how your last night ended', async () => {
    renderHome({ user: member, mocks: [games(), nights([night]), clubs()] });
    const last = (await screen.findByRole('heading', { name: 'Thursday Club' })).closest('section');
    expect(within(last).getByText('+6,200')).toBeInTheDocument();
    expect(within(last).getByText('You')).toBeInTheDocument();
    expect(within(last).getByText('−5,650')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Open tables' })).not.toBeInTheDocument();
  });
});

describe('Home, back from Google', () => {
  beforeEach(() => { window.location.hash = '#id_token=x'; });
  const guest = { name: 'Asha', roles: ['GUEST'] };

  it('signs in someone who was playing as a guest, and takes them back to where they were', async () => {
    takeRedirectToken.mockReturnValue('google-token');
    googleLogin.mockResolvedValueOnce({ token: 'jwt-2' });
    sessionStorage.setItem('invite', '/t/ABC234');
    const login = vi.fn();
    renderHome({ user: guest, login });
    expect(await screen.findByText(/^Invite/)).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('jwt-2');
  });

  it('keeps the error on screen', async () => {
    takeRedirectToken.mockImplementation(() => { throw new Error('Google sign-in was cancelled.'); });
    renderHome({ user: guest });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Google sign-in was cancelled.'));
  });
});
