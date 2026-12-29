import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import { TABLE_BY_CODE } from '@/graphql/queries';
import Invite from '../Invite';

const guestLogin = vi.fn();
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ guestLogin, googleLogin: vi.fn() }) }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Google</button> }));

const table = {
  __typename: 'TablePreview', id: 'g1', code: 'ABC234', hostName: 'Asha', smallBlindAmount: 50, bigBlindAmount: 100,
  playerCount: 1, maxPlayers: 6, isYourGame: false,
  players: [{ __typename: 'TableGuest', name: 'Asha', avatar: '3', isBot: false }],
};
const request = { query: TABLE_BY_CODE, variables: { code: 'ABC234' } };

function Table() {
  return <p>At the table, sit: {String(useLocation().state?.sit)}, watch: {String(useLocation().state?.watch)}</p>;
}

function open(mock, ctx) {
  render(
    <MemoryRouter initialEntries={['/t/ABC234']}>
      <MockedProvider mocks={[{ request, ...mock }]}>
        <AuthContext.Provider value={{ isLoggedIn: false, login: vi.fn(), ...ctx }}>
          <Routes>
            <Route path="/t/:code" element={<Invite />} />
            <Route path="/game/:id" element={<Table />} />
          </Routes>
        </AuthContext.Provider>
      </MockedProvider>
    </MemoryRouter>
  );
}

describe('Invite', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it('shows the table, then seats a new guest after they give a name', async () => {
    guestLogin.mockResolvedValue({ token: 'jwt' });
    open({ result: { data: { tableByCode: table } } });
    expect(await screen.findByRole('heading', { name: /asha/i })).toBeInTheDocument();
    expect(screen.getByText('50/100')).toBeInTheDocument();
    expect(sessionStorage.getItem('invite')).toBe('/t/ABC234'); // Google's page comes back to Home

    await userEvent.type(screen.getByLabelText(/your name/i), 'Ravi');
    await userEvent.click(screen.getByRole('button', { name: /take a seat/i }));

    await waitFor(() => expect(screen.getByText(/sit: true/i)).toBeInTheDocument());
  });

  it('seats someone who is signed in with one tap', async () => {
    open({ result: { data: { tableByCode: table } } }, { isLoggedIn: true });
    await userEvent.click(await screen.findByRole('button', { name: /take a seat/i }));
    expect(screen.getByText(/sit: true/i)).toBeInTheDocument();
  });

  it('says so when the table is full', async () => {
    open({ result: { data: { tableByCode: { ...table, playerCount: 6 } } } }, { isLoggedIn: true });
    expect(await screen.findByText(/table is full/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /take a seat/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /just watch/i }));
    expect(screen.getByText(/watch: true/i)).toBeInTheDocument();
  });

  it('lets a new guest watch instead of playing', async () => {
    guestLogin.mockResolvedValue({ token: 'jwt' });
    open({ result: { data: { tableByCode: table } } });
    await userEvent.type(await screen.findByLabelText(/your name/i), 'Mina');
    await userEvent.click(screen.getByRole('button', { name: /just watch/i }));
    expect(await screen.findByText(/sit: undefined, watch: true/i)).toBeInTheDocument();
  });

  it('does not call a table missing when the connection failed', async () => {
    open({ error: new Error('Failed to fetch') });
    expect(await screen.findByRole('heading', { name: 'Could not load this page' })).toBeInTheDocument();
    expect(screen.queryByText('Table not found')).not.toBeInTheDocument();
  });

  it('explains a code that leads nowhere', async () => {
    open({ result: { errors: [{ message: 'No table has this code. It may have closed.', extensions: { classification: 'NOT_FOUND' } }] } });
    expect(await screen.findByText(/no table has this code/i)).toBeInTheDocument();
    expect(sessionStorage.getItem('invite')).toBeNull();
  });
});
