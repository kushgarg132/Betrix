import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '@/context/AuthContext';
import PageWrapper from '@/components/layout/PageWrapper';
import KeepResults from '@/components/auth/KeepResults';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import PlayerAvatar from '@/components/ui/player-avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatChips } from '@/lib/utils';

// No account balance: chips are play money scoped to a table, not the account (see AuthContext /
// backend User.balance, deprecated). Table chips show on the table itself, not here.
function StatTile({ label, value, valueClassName }) {
  return (
    <div className="bg-surface border border-border rounded-[var(--radius-xl)] p-4">
      <div className={`tabular-nums text-2xl font-bold ${valueClassName || 'text-text'}`}>{value}</div>
      <div className="text-text-muted text-xs mt-1">{label}</div>
    </div>
  );
}

export default function Profile() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  if (!user) {
    return (
      <PageWrapper>
        <div className="max-w-2xl mx-auto space-y-4 py-8">
          <Skeleton className="h-32 w-full rounded-[var(--radius-xl)]" />
          <div className="grid grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20" />)}
          </div>
        </div>
      </PageWrapper>
    );
  }

  const isGuest = user.roles?.includes('GUEST');
  const netProfit = user.netProfit ?? 0;

  return (
    <PageWrapper>
      <div className="max-w-2xl mx-auto space-y-4 py-4">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 border-2 border-border-strong">
            <AvatarFallback className="text-xl font-display"><PlayerAvatar avatar={user.avatarUrl} name={user.name || user.username} /></AvatarFallback>
          </Avatar>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl text-text">{user.name}</h1>
            {isGuest && <Badge variant="surface">Guest</Badge>}
          </div>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Hands Played" value={(user.handsPlayed ?? 0).toLocaleString()} />
          <StatTile label="Hands Won" value={(user.handsWon ?? 0).toLocaleString()} />
          <StatTile label="Win Rate" value={`${user.winRate ?? 0}%`} />
          <StatTile
            label="Net Result"
            value={formatChips(netProfit)}
            valueClassName={netProfit >= 0 ? 'text-text' : 'text-text'}
          />
        </div>

        {isGuest && (
          <KeepResults returnTo="/profile" />
        )}
        <Button variant="surface" onClick={() => { logout(); navigate('/'); }}>Sign out</Button>
      </div>
    </PageWrapper>
  );
}
