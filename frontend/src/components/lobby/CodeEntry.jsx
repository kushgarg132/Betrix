import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function CodeEntry() {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const ready = code.length === 6;

  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (ready) navigate(`/t/${code}`); }}>
      <Input
        aria-label="Table code"
        placeholder="Table code"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        className="flex-1 min-w-0 h-13"
      />
      <Button type="submit" variant="surface" size="lg" disabled={!ready} aria-label="Join with the code">Join</Button>
    </form>
  );
}
