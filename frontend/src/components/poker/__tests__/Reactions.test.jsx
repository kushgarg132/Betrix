import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import Reactions, { ReactButton } from '../Reactions';

it('sends a reaction, then rests for two seconds', () => {
  vi.useFakeTimers();
  const onReact = vi.fn();
  render(<Reactions onReact={onReact} />);
  expect(screen.getAllByRole('button')).toHaveLength(6);
  fireEvent.click(screen.getByRole('button', { name: 'Ouch' }));
  expect(onReact).toHaveBeenCalledWith('OUCH');
  expect(screen.getByRole('button', { name: 'Wow' })).toBeDisabled();
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole('button', { name: 'Wow' })).toBeEnabled();
  vi.useRealTimers();
});

it('opens beside your cards on a phone, and closes once you have reacted', () => {
  const onReact = vi.fn();
  render(<ReactButton onReact={onReact} />);
  fireEvent.click(screen.getByRole('button', { name: 'React' }));
  fireEvent.click(screen.getByRole('button', { name: 'Nice hand' }));
  expect(onReact).toHaveBeenCalledWith('NICE_HAND');
  expect(screen.queryByRole('button', { name: 'Nice hand' })).not.toBeInTheDocument();
});
