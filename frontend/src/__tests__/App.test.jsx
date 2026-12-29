import { render, screen } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthContext } from '@/context/AuthContext';
import App from '../App';

vi.mock('@/pages/Home', () => ({ default: () => <p>Home page</p> }));

beforeEach(() => { window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); });

it('opens Home for an old link to the lobby', async () => {
  window.history.pushState({}, '', '/lobby');
  render(<MockedProvider mocks={[]}><AuthContext.Provider value={{ isLoggedIn: true, user: { name: 'Kush', roles: ['USER'] } }}><App /></AuthContext.Provider></MockedProvider>);
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/');
});
