import React from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export default function EmptyLobbyState({ onCreate }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-28 h-16 rounded-full mb-6 border-2 border-dashed border-border-strong opacity-60" />
      <h3 className="text-text font-semibold text-lg mb-2">No tables yet</h3>
      <p className="text-text-muted text-sm max-w-xs mb-6">
        Create a table and send your friends the link, or enter a code above.
      </p>
      <Button onClick={onCreate} className="gap-2">
        <Plus size={16} />
        Create table
      </Button>
    </div>
  );
}
