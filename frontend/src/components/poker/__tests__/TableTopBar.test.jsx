import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { soundOn } from '@/lib/sounds';
import TableTopBar from '../TableTopBar';

beforeEach(() => localStorage.clear());

it('turns the sound off and on, and remembers it', async () => {
  const bar = <TableTopBar game={{ code: 'ABC234', smallBlindAmount: 50, bigBlindAmount: 100 }} status="online" unread={0} />;
  const { unmount } = render(bar);
  await userEvent.click(screen.getByRole('button', { name: 'Mute' }));
  expect(soundOn()).toBe(false);

  unmount();
  render(bar);
  await userEvent.click(screen.getByRole('button', { name: 'Unmute' }));
  expect(soundOn()).toBe(true);
  expect(screen.getByRole('button', { name: 'Mute' })).toBeInTheDocument();
});
