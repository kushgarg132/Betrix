import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing/react';
import { describe, expect, it, vi } from 'vitest';
import { ADMIN_OVERVIEW } from '@/graphql/queries';
import { DELETE_GAME } from '@/graphql/mutations';
import AdminPanel from '../AdminPanel';

const week = (nights, hands, people, newAccounts) => ({ __typename: 'AdminWeek', nights, hands, people, newAccounts });
const table = {
  __typename: 'AdminTable', id: 'g1', hostName: 'Asha', clubName: 'Thursday Club', publicTable: false, playing: true, stuck: false, hands: 12,
  smallBlindAmount: 50, bigBlindAmount: 100, createdAt: new Date(Date.now() - 95 * 60000).toISOString(),
  players: [{ __typename: 'TableGuest', name: 'Asha', avatar: '1', isBot: false }, { __typename: 'TableGuest', name: 'Ravi', avatar: '2', isBot: false }],
};
const overview = (over) => ({
  request: { query: ADMIN_OVERVIEW },
  result: { data: { adminOverview: { __typename: 'AdminOverview', thisWeek: week(4, 212, 9, 1), lastWeek: week(1, 40, 3, 0), tables: [table], nights: [], clubs: [], ...over } } },
});
const open = (...mocks) => render(<MemoryRouter><MockedProvider mocks={mocks}><AdminPanel /></MockedProvider></MemoryRouter>);

describe('AdminPanel', () => {
  it('says how the week went, next to the one before', async () => {
    open(overview());
    expect(await screen.findByRole('heading', { name: '4 nights this week' })).toBeInTheDocument();
    expect(screen.getByText('212 hands, 9 people and 1 new account. Last week: 1 night, 40 hands, 3 people and 0 new accounts.')).toBeInTheDocument();
  });

  it('does not read out zeros for a week nobody played', async () => {
    open(overview({ lastWeek: week(0, 0, 0, 0) }));
    expect(await screen.findByText('212 hands, 9 people and 1 new account. Nobody played last week.')).toBeInTheDocument();
  });

  it('shows a private table with who is there', async () => {
    open(overview());
    const row = (await screen.findByText(/asha.s table/i)).closest('li');
    expect(row).toHaveTextContent('Asha, Ravi');
    expect(row).toHaveTextContent('Thursday Club, 50/100, 12 hands, open for 1 h 35 min');
    expect(within(row).queryByText(/stuck/i)).not.toBeInTheDocument();
  });

  it('points at a stuck table, and closes it after asking twice', async () => {
    const closed = vi.fn(() => ({ data: { deleteGame: true } }));
    open(overview({ tables: [{ ...table, stuck: true }] }), { request: { query: DELETE_GAME, variables: { gameId: 'g1' } }, result: closed }, overview({ tables: [] }));
    expect(await screen.findByText(/stuck/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close table' }));
    expect(closed).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Close it now' }));
    await waitFor(() => expect(screen.getByText('Nobody is playing right now.')).toBeInTheDocument());
    expect(closed).toHaveBeenCalled();
  });

  it('lists recent nights and the clubs', async () => {
    open(overview({
      nights: [{ __typename: 'AdminNight', id: 'n1', clubName: null, startedAt: '2026-12-24T18:00:00Z', endedAt: '2026-12-24T21:00:00Z', hands: 86, people: ['Asha', 'Dev'] }],
      clubs: [{ __typename: 'AdminClub', id: 'c1', name: 'Thursday Club', members: 5, nights: 0, lastPlayedAt: null }],
    }));
    expect(await screen.findByText('Asha, Dev')).toBeInTheDocument();
    expect(screen.getByText('5 members, has not played yet')).toBeInTheDocument();
  });
});
