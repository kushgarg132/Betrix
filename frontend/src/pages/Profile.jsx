import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '@/context/AuthContext';
import KeepResults from '@/components/auth/KeepResults';
import PageWrapper from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/button';
import Figure from '@/components/ui/figure';
import PlayerAvatar from '@/components/ui/player-avatar';
import { Drawing } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';

// No account balance: chips are play money at one table, not on the account.
export default function Profile() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  if (!user) return <PageWrapper className="max-w-[90rem] *:max-w-xl"><Skeleton className="h-80 w-full" aria-busy="true" /></PageWrapper>;

  const isGuest = user.roles?.includes('GUEST');
  return (
    <PageWrapper className="max-w-[90rem] space-y-10 *:max-w-xl">
      <header className="flex items-center gap-5">
        <span className="size-20 shrink-0 rounded-full overflow-hidden flex items-center justify-center text-2xl bg-seat border border-border-strong">
          <PlayerAvatar avatar={user.avatarUrl} name={user.name} />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-4xl lg:text-5xl leading-tight break-words">{user.name}</h1>
          {isGuest && <p className="text-text-muted text-sm mt-1">Guest</p>}
        </div>
      </header>

      {user.handsPlayed > 0 ? (
        <dl className="border-t border-border">
          {[
            ['Won or lost, all nights', <Figure net value={user.netProfit ?? 0} />],
            ['Hands played', <Figure value={user.handsPlayed} />],
            ['Hands won', <Figure value={user.handsWon ?? 0} />],
            ['Share of hands won', <span className="figure">{Math.round(user.winRate ?? 0)}%</span>],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 min-h-17 border-b border-border">
              <dt className="text-text-muted">{label}</dt>
              <dd className="text-3xl leading-none">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="space-y-6">
          <Drawing name="night" />
          <p className="text-text-muted">{isGuest ? 'Each night has its own recap. With an account, your totals over all nights appear here.' : 'Your results appear here after your first hand.'}</p>
        </div>
      )}

      {isGuest && <KeepResults returnTo="/profile" />}
      <Button variant="surface" size="lg" onClick={() => { logout(); navigate('/'); }}>Sign out</Button>
    </PageWrapper>
  );
}
