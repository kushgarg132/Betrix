import React, { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import BottomSheet from '../BottomSheet';

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Chat</button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="At the table"><input aria-label="Message" /></BottomSheet>
    </>
  );
}

describe('BottomSheet', () => {
  it('holds the keyboard while it is open, and gives it back when it closes', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Chat' }));
    const sheet = await screen.findByRole('dialog', { name: 'At the table' });
    for (let i = 0; i < 4; i++) {
      await userEvent.tab();
      expect(sheet).toContainElement(document.activeElement);
    }
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Chat' })).toHaveFocus());
  });
});
