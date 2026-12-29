import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** One field, one button. onSave may reject: the message shows under the field. */
export default function ClubNameForm({ action, initial = '', onSave }) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await onSave(name.trim()); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex gap-2">
        <Input aria-label="Club name" placeholder="Club name" maxLength={30} className="flex-1 min-w-0 h-11"
          value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" variant="outline" disabled={busy || name.trim().length < 2}>{action}</Button>
      </div>
      {error && <p role="alert" className="text-danger text-sm">{error}</p>}
    </form>
  );
}
