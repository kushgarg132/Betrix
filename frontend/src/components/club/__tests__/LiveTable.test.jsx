import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import LiveTable from '../LiveTable';

const show = (...names) => render(<MemoryRouter><LiveTable table={{
  id: 'g1', hostName: 'Asha', smallBlindAmount: 50, bigBlindAmount: 100, playerCount: names.length, maxPlayers: 6,
  players: names.map((name) => ({ name, avatar: null })),
}} /></MemoryRouter>);

it('names the host once, and whoever sits with them', () => {
  show('Asha', 'Dev', 'Ravi');
  expect(screen.getByText('50/100, with Dev, Ravi')).toBeInTheDocument();
});
it('says nothing more when the host sits alone', () => {
  show('Asha');
  expect(screen.getByText('50/100')).toBeInTheDocument();
});
