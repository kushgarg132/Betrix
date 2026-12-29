import React, { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ADD_BOT } from '@/graphql/mutations';

const DIFFICULTIES = [
  { value: 'EASY',   label: 'Easy' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HARD',   label: 'Hard'  },
];

export default function AddBotButton({ gameId, disabled }) {
  const [selected, setSelected] = useState('MEDIUM');
  const [addBot, { loading }] = useMutation(ADD_BOT);

  const handleAdd = async () => {
    try {
      await addBot({ variables: { gameId, difficulty: selected } });
      toast.success(`${selected.charAt(0) + selected.slice(1).toLowerCase()} bot added to table`);
    } catch (err) {
      toast.error(err.message || 'Failed to add bot');
    }
  };

  return (
    <div className="space-y-2">
      <h3 className="text-base font-semibold">Add a bot</h3>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="How good the bot is">
        {DIFFICULTIES.map((d) => (
          <Button key={d.value} variant={selected === d.value ? 'outline' : 'surface'} aria-pressed={selected === d.value} onClick={() => setSelected(d.value)}>{d.label}</Button>
        ))}
      </div>
      <Button
        variant="surface"
        className="w-full"
        onClick={handleAdd}
        disabled={disabled || loading}
        aria-label="Add bot player"
      >
        {loading ? <Loader2 size={12} className="animate-spin" /> : <BotIcon size={12} />}
        {loading ? 'Adding…' : 'Add bot'}
      </Button>
    </div>
  );
}

function BotIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="10" rx="2"/>
      <circle cx="12" cy="5" r="2"/>
      <line x1="12" y1="7" x2="12" y2="11"/>
      <line x1="8" y1="16" x2="8" y2="16" strokeWidth="3"/>
      <line x1="16" y1="16" x2="16" y2="16" strokeWidth="3"/>
      <line x1="7" y1="21" x2="7" y2="21"/>
      <line x1="17" y1="21" x2="17" y2="21"/>
    </svg>
  );
}
