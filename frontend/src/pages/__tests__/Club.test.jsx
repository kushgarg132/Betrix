import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import { CLUB_BY_CODE, CLUB_PAGE } from '@/graphql/queries';
import { JOIN_CLUB, REMOVE_CLUB_MEMBER } from '@/graphql/mutations';
import Club from '../Club';
import JoinClub from '../JoinClub';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ googleLogin: vi.fn() }) }));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => true }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Google</button> }));

const member = (id, name, extra) => ({ __typename: 'ClubMember', id, name, avatar: null, isOwner: false, isYou: false, ...extra });
const page = (club, leaderboard = []) => ({
  club: {
    __typename: 'Club', id: 'c1', name: 'Thursday Club', joinCode: 'ABCD2345', isOwner: true, liveTables: [],
    members: [member('m1', 'Asha', { isOwner: true, isYou: true }), member('m2', 'Ravi')], ...club,
  },
  clubNights: [], leaderboard,
});
const asked = (data, days = null) => ({ request: { query: CLUB_PAGE, variables: { id: 'c1', days } }, result: { data } });

function open(path, mocks, ctx) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <MockedProvider mocks={mocks}>
        <AuthContext.Provider value={{ isLoggedIn: true, user: { roles: ['USER'] }, login: vi.fn(), ...ctx }}>
          <Routes>
            <Route path="/club/:id" element={<Club />} />
            <Route path="/c/:code" element={<JoinClub />} />
          </Routes>
        </AuthContext.Provider>
      </MockedProvider>
    </MemoryRouter>
  );
}

describe('Club', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows the leaderboard and a game that is on', async () => {
    const table = {
      __typename: 'TablePreview', id: 'g1', code: 'ABC234', hostName: 'Ravi', smallBlindAmount: 50, bigBlindAmount: 100, playerCount: 1,
      maxPlayers: 6, isYourGame: false, players: [{ __typename: 'TableGuest', name: 'Ravi', avatar: null, isBot: false }],
    };
    open('/club/c1', [asked(page({ liveTables: [table] }, [
      { __typename: 'LeaderboardRow', name: 'Ravi', avatar: null, isYou: false, nights: 3, net: 4200, bestNight: 5000 },
    ]))]);
    expect(await screen.findByText('+4,200')).toBeInTheDocument();
    expect(screen.getByText('3 nights, best +5,000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument();
  });

  it('explains what will appear in a new club, and offers to start the first night', async () => {
    open('/club/c1', [asked(page())]);
    expect(await screen.findByText(/when your first night ends/i)).toBeInTheDocument();
    expect(document.querySelector('img[alt=""]')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Nights' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start tonight/i })).toBeInTheDocument();
  });

  it('tells someone outside the club apart from a failed connection', async () => {
    const request = { query: CLUB_PAGE, variables: { id: 'c1', days: null } };
    open('/club/c1', [{ request, error: new Error('Failed to fetch') },
      { request, result: { errors: [{ message: 'Access denied', extensions: { classification: 'FORBIDDEN' } }] } }]);
    expect(await screen.findByRole('heading', { name: 'Could not load this page' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'You are not in this club' })).toBeInTheDocument();
  });

  it('asks twice before removing a member', async () => {
    const removed = vi.fn(() => ({ data: { removeClubMember: true } }));
    open('/club/c1', [asked(page()), asked(page({ members: [member('m1', 'Asha', { isOwner: true, isYou: true })] })),
      { request: { query: REMOVE_CLUB_MEMBER, variables: { clubId: 'c1', memberId: 'm2' } }, result: removed }]);
    await userEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ravi' }));
    expect(removed).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ravi' }));
    await waitFor(() => expect(screen.queryByText('Ravi')).not.toBeInTheDocument());
  });

  it('keeps owner controls from other members', async () => {
    open('/club/c1', [asked(page({ isOwner: false }))]);
    expect(await screen.findByRole('button', { name: /leave the club/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manage' })).not.toBeInTheDocument();
  });
});

describe('JoinClub', () => {
  const link = { request: { query: CLUB_BY_CODE, variables: { code: 'ABCD2345' } },
    result: { data: { clubByCode: { __typename: 'ClubPreview', id: 'c1', name: 'Thursday Club', memberCount: 2, isMember: false } } } };

  it('joins with one tap when signed in', async () => {
    open('/c/ABCD2345', [link, { request: { query: JOIN_CLUB, variables: { code: 'ABCD2345' } },
      result: { data: { joinClub: { __typename: 'Club', id: 'c1' } } } }, asked(page({ isOwner: false }))]);
    await userEvent.click(await screen.findByRole('button', { name: /join the club/i }));
    expect(await screen.findByText('Leaderboard')).toBeInTheDocument();
  });

  it('does not call a club missing when the connection failed', async () => {
    open('/c/ABCD2345', [{ request: link.request, error: new Error('Failed to fetch') }]);
    expect(await screen.findByRole('heading', { name: 'Could not load this page' })).toBeInTheDocument();
  });

  it('asks a guest to sign in, and remembers the way back', async () => {
    open('/c/ABCD2345', [link], { user: { roles: ['GUEST'] } });
    expect(await screen.findByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /join the club/i })).not.toBeInTheDocument();
    expect(sessionStorage.getItem('invite')).toBe('/c/ABCD2345');
  });
});
