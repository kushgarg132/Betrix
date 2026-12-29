import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import BottomTabBar from '../BottomTabBar';

const renderAt = (path, user) => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthContext.Provider value={{ isLoggedIn: !!user, user }}>
      <BottomTabBar />
    </AuthContext.Provider>
  </MemoryRouter>
);

describe('BottomTabBar', () => {
  it('shows Home, Clubs and Profile, and Admin only for admins', () => {
    renderAt('/', { roles: ['USER'] });
    expect(screen.getByRole('link', { name: /home/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /clubs/i })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: /profile/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('marks Clubs on a club page', () => {
    renderAt('/club/c1', { roles: ['USER'] });
    expect(screen.getByRole('link', { name: /clubs/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /home/i })).not.toHaveAttribute('aria-current');
  });

  it('adds Admin for admins', () => {
    renderAt('/', { roles: ['ADMIN'] });
    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
  });

  it('is hidden when you are signed out and at the table', () => {
    expect(renderAt('/game/g1', { roles: ['USER'] }).container).toBeEmptyDOMElement();
    expect(renderAt('/').container).toBeEmptyDOMElement();
  });
});
