import React, { useState } from 'react';
import { Button } from './button';

/** Asks a second time before it does something you cannot take back. */
export default function ConfirmButton({ children, confirm, onConfirm, ...props }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button {...props} variant={asked ? 'danger' : props.variant} onBlur={() => setAsked(false)}
      onClick={() => { if (asked) { setAsked(false); onConfirm(); } else setAsked(true); }}>
      {asked ? confirm : children}
    </Button>
  );
}
