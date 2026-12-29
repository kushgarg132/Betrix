import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import ChatDrawer from '../ChatDrawer';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('../HandHistory', () => ({ default: () => null }));

it('keeps what you wrote until it is sent', async () => {
  const onSend = vi.fn().mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValueOnce({});
  render(<ChatDrawer docked messages={[]} heroId="p1" onSend={onSend} onReact={() => {}} />);
  const box = screen.getByLabelText('Message');
  await userEvent.type(box, 'Nice hand{Enter}');
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Your message was not sent. Try again.'));
  expect(box).toHaveValue('Nice hand');
  await userEvent.type(box, '{Enter}');
  await waitFor(() => expect(box).toHaveValue(''));
  expect(onSend).toHaveBeenLastCalledWith('Nice hand');
});

it('lets the last hand scroll away with the messages on a phone, and keeps it in sight on a computer', () => {
  const props = { messages: [], heroId: 'p1', onSend: vi.fn(), onReact: vi.fn(), lastHand: { winners: [{ id: 'p2', name: 'Bob', lastWinAmount: 40 }] } };
  const scroller = () => screen.getByRole('list', { name: 'Messages' }).parentElement;
  const { unmount } = render(<ChatDrawer open onClose={vi.fn()} {...props} />);
  expect(scroller()).toContainElement(screen.getByText(/bob won 40/i));
  unmount();
  render(<ChatDrawer docked {...props} />);
  expect(scroller()).not.toContainElement(screen.getByText(/bob won 40/i));
});
