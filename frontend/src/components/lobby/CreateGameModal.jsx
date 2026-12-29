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
  const [selected, setSelected] = useState(null);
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
      if (b < s) { setLocalError('Big blind must be ≥ small blind.'); return; }
      onSubmit(Math.round(s), Math.round(b), publicTable, clubId);
    } else if (selected) {
      onSubmit(selected.small, selected.big, publicTable, clubId);
    } else {
      setLocalError('Choose a blind level or enter custom amounts.');
    }
  };

  const err = error || localError;

  return (
    <div className="space-y-5">
      <p className="text-text-muted text-sm">Pick the blinds. Everyone starts with 10,000 chips.</p>

      {/* Preset grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {BLIND_PRESETS.map((p) => {
          const isSelected = !custom && selected?.small === p.small;
          return (
            <button
              key={p.small}
              onClick={() => handlePreset(p)}
              className={cn(
                'py-3 px-4 rounded-[var(--radius-lg)] border text-sm font-semibold transition-all duration-150 text-center',
                isSelected
                  ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan shadow-[var(--glow-sm)]'
                  : 'border-border bg-surface-elevated text-text-muted hover:border-neon-cyan/40 hover:text-text'
              )}
            >
              <span className="font-mono tabular-nums">{p.small}/{p.big}</span>
            </button>
          );
        })}

        {/* Custom option */}
        <button
          onClick={() => { setCustom(true); setSelected(null); }}
          className={cn(
            'col-span-2 py-3 px-4 rounded-[var(--radius-lg)] border text-sm font-semibold transition-all duration-150',
            custom
              ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan'
              : 'border-dashed border-border text-text-dim hover:border-neon-cyan/40 hover:text-text'
          )}
        >
          Custom blinds
        </button>
      </div>

      {/* Custom fields */}
      {custom && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="sb">Small Blind</Label>
            <Input id="sb" type="number" min="1" max="1000" placeholder="e.g. 10" value={smallBlind} onChange={e => setSmallBlind(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bb">Big Blind</Label>
            <Input id="bb" type="number" min="1" max="1000" placeholder="e.g. 20" value={bigBlind} onChange={e => setBigBlind(e.target.value)} />
          </div>
        </div>
      )}

      {clubs.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="club">Club</Label>
          <select id="club" value={clubId} onChange={(e) => setClubId(e.target.value)}
            className="w-full h-11 px-3 rounded-[var(--radius)] bg-surface-elevated border border-border-strong text-text text-base">
            <option value="">No club</option>
            {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}

      <label className="flex items-center justify-between gap-3 min-h-11 text-sm text-text cursor-pointer">
        Show in the open list, so anyone can join
        <input type="checkbox" className="size-5 accent-neon-cyan" checked={publicTable}
          onChange={(e) => setPublicTable(e.target.checked)} />
      </label>

      {err && <p className="text-danger text-sm">{err}</p>}

      <Button onClick={handleCreate} disabled={loading} className="w-full" size="lg">
        {loading ? 'Creating…' : 'Create Table'}
      </Button>
    </div>
  );
}

export default function CreateGameModal({ open, onClose, ...form }) {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (!isDesktop) {
    return (
      <BottomSheet open={open} onClose={onClose} title="Create New Table">
        <CreateGameForm {...form} />
      </BottomSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Create New Table</DialogTitle>
          <DialogDescription>Choose stakes to start a Texas Hold'em game.</DialogDescription>
        </DialogHeader>
        <CreateGameForm {...form} />
      </DialogContent>
    </Dialog>
  );
}
