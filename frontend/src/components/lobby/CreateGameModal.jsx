import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import BottomSheet from '@/components/layout/BottomSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BLIND_PRESETS, cn } from '@/lib/utils';
import { useMediaQuery } from '@/hooks/useMediaQuery';

function CreateGameForm({ onSubmit, loading, error, clubs = [], clubId: initialClub = '' }) {
  const [clubId, setClubId] = useState(initialClub);
  const [selected, setSelected] = useState(BLIND_PRESETS.find((p) => p.big === 100));
  const [custom, setCustom] = useState(false);
  const [smallBlind, setSmallBlind] = useState('');
  const [bigBlind, setBigBlind] = useState('');
  const [publicTable, setPublicTable] = useState(false);
  const [localError, setLocalError] = useState('');

  const handlePreset = (preset) => {
    setSelected(preset);
    setCustom(false);
    setLocalError('');
  };

  const handleCreate = () => {
    if (custom) {
      const s = parseInt(smallBlind, 10);
      const b = parseInt(bigBlind, 10);
      if (!s || s <= 0) { setLocalError('Enter a valid small blind.'); return; }
      if (!b || b <= 0) { setLocalError('Enter a valid big blind.'); return; }
      if (b < s) { setLocalError('The big blind cannot be less than the small blind.'); return; }
      onSubmit(Math.round(s), Math.round(b), publicTable, clubId);
    } else {
      onSubmit(selected.small, selected.big, publicTable, clubId);
    }
  };

  const err = error || localError;

  const choice = (on) => cn('min-h-13 px-2 rounded-full text-sm font-semibold tabular-nums ring-1 ring-inset transition-colors',
    on ? 'ring-text bg-seat text-text' : 'ring-border-strong text-text-muted hover:text-text hover:bg-seat');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 *:grow *:basis-[30%]" role="group" aria-label="Blinds">
        {BLIND_PRESETS.map((p) => {
          const on = !custom && selected.small === p.small;
          return <button key={p.small} type="button" aria-pressed={on} onClick={() => handlePreset(p)} className={choice(on)}>{p.small}/{p.big}</button>;
        })}
        <button type="button" aria-pressed={custom} onClick={() => setCustom(true)} className={cn(choice(custom), 'basis-full')}>Other blinds</button>
      </div>

      {custom && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="sb">Small blind</Label>
            <Input id="sb" type="number" min="1" max="1000" value={smallBlind} onChange={e => setSmallBlind(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bb">Big blind</Label>
            <Input id="bb" type="number" min="1" max="1000" value={bigBlind} onChange={e => setBigBlind(e.target.value)} />
          </div>
        </div>
      )}

      {clubs.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="club">Club</Label>
          <select id="club" value={clubId} onChange={(e) => setClubId(e.target.value)}
            className="w-full h-13 px-4 rounded-[var(--radius)] bg-surface border border-border-strong text-text text-base">
            <option value="">No club</option>
            {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}

      <label className="flex items-center justify-between gap-3 min-h-11 text-sm text-text cursor-pointer">
        Show in the open list, so anyone can join
        <input type="checkbox" className="size-5 accent-ember" checked={publicTable}
          onChange={(e) => setPublicTable(e.target.checked)} />
      </label>

      {err && <p role="alert" className="alert text-sm">{err}</p>}

      <Button onClick={handleCreate} disabled={loading} className="w-full" size="lg">
        {loading ? 'Opening…' : 'Open the table'}
      </Button>
    </div>
  );
}

export default function CreateGameModal({ open, onClose, ...form }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (!isDesktop) {
    return (
      <BottomSheet open={open} onClose={onClose} title="Start a night">
        <p className="text-text-muted text-sm mb-5">Pick the blinds. Everyone starts with 10,000 chips.</p>
        <CreateGameForm {...form} />
      </BottomSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Start a night</DialogTitle>
          <DialogDescription>Pick the blinds. Everyone starts with 10,000 chips.</DialogDescription>
        </DialogHeader>
        <CreateGameForm {...form} />
      </DialogContent>
    </Dialog>
  );
}
