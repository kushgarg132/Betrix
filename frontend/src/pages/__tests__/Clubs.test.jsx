import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import { MY_CLUBS } from '@/graphql/queries';
import { CREATE_CLUB } from '@/graphql/mutations';
import Clubs from '../Clubs';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ googleLogin: vi.fn() }) }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Continue with Google</button> }));

const member = (id) => ({ __typename: 'ClubMember', id, name: id, avatar: null, isOwner: false, isYou: false });
const club = { __typename: 'Club', id: 'c1', name: 'Thursday Club', joinCode: 'JOIN2345', isOwner: true, members: ['a', 'b', 'c'].map(member), liveTables: [] };
const mine = (myClubs) => ({ request: { query: MY_CLUBS }, result: { data: { myClubs } }, maxUsageCount: Number.POSITIVE_INFINITY });

const open = (mocks, roles = ['USER']) => render(
  <MemoryRouter initialEntries={['/clubs']}>
    <MockedProvider mocks={mocks}>
      <AuthContext.Provider value={{ isLoggedIn: true, user: { name: 'Kush', roles }, login: vi.fn() }}>
        <Routes><Route path="/clubs" element={<Clubs />} /><Route path="/club/:id" element={<p>The club page</p>} /></Routes>
      </AuthContext.Provider>
    </MockedProvider>
  </MemoryRouter>
);

describe('Clubs', () => {
  it('lists your clubs', async () => {
    open([mine([club])]);
    expect(await screen.findByRole('link', { name: /Thursday Club/ })).toHaveAttribute('href', '/club/c1');
    expect(screen.getByText('3 members')).toBeInTheDocument();
  });

  it('starts a club and opens it', async () => {
    open([mine([]), { request: { query: CREATE_CLUB, variables: { name: 'Friday Club' } }, result: { data: { createClub: { ...club, id: 'c2', name: 'Friday Club' } } } }]);
    await userEvent.type(await screen.findByLabelText('Club name'), 'Friday Club');
    expect(document.querySelector('img[alt=""]')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start club' }));
    expect(await screen.findByText('The club page')).toBeInTheDocument();
  });

  it('asks a guest to sign in with Google first', () => {
    open([], ['GUEST']);
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(screen.queryByLabelText('Club name')).not.toBeInTheDocument();
  });
});
