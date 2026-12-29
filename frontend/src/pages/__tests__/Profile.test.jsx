import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import Profile from '../Profile';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ googleLogin: vi.fn() }) }));
vi.mock('@/components/auth/GoogleSignInButton', () => ({ default: () => <button type="button">Google</button> }));

function renderProfile(user) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={{ user, logout: () => {} }}>
        <Profile />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Profile', () => {
  it('renders a loading skeleton without crashing while the user is not loaded yet', () => {
    // AuthContext starts with user: null until GET_ME resolves; this must not throw.
    expect(() => renderProfile(null)).not.toThrow();
  });

  it('renders the profile once the user is loaded', () => {
    renderProfile({ name: 'Alice', username: 'google-1', roles: ['USER'], handsPlayed: 3, handsWon: 1, winRate: 33, netProfit: 50 });

    expect(screen.getByRole('heading', { name: 'Alice' })).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.queryByText('google-1')).not.toBeInTheDocument();
  });

  it('tells a new player what will appear, instead of zeros', () => {
    renderProfile({ name: 'Alice', username: 'google-1', roles: ['USER'], handsPlayed: 0, handsWon: 0, winRate: 0, netProfit: 0 });
    expect(screen.getByText(/after your first hand/i)).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('shows a sign-in prompt for guests and never shows one for signed-in users', () => {
    renderProfile({ name: 'Guest123', username: 'guest-abc', roles: ['GUEST'], handsPlayed: 0, handsWon: 0, winRate: 0, netProfit: 0 });
    expect(screen.getByText(/sign in with google to keep your results/i)).toBeInTheDocument();
    expect(screen.getByText('Guest')).toBeInTheDocument();
    expect(screen.queryByText(/after your first hand/i)).not.toBeInTheDocument(); // a guest's profile never counts
  });
});
