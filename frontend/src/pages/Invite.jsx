import React, { useContext, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { TABLE_BY_CODE } from '@/graphql/queries';
import SignIn, { useSignIn } from '@/components/auth/SignIn';
import CodeEntry from '@/components/lobby/CodeEntry';
import PlayerAvatar from '@/components/ui/player-avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatBlinds } from '@/lib/utils';

/** What a friend sees after tapping an invite link: the table first, then a name and a seat. */
export default function Invite() {
  const { code } = useParams();
  const { isLoggedIn } = useContext(AuthContext);
  const navigate = useNavigate();
  const { data, error } = useQuery(TABLE_BY_CODE, { variables: { code }, fetchPolicy: 'network-only' });
  const table = data?.tableByCode;
  const takeSeat = () => navigate(`/game/${table.id}`, { state: { sit: true } });
  const session = useSignIn(() => { sessionStorage.removeItem('invite'); takeSeat(); });

  useEffect(() => {
    if (!isLoggedIn) sessionStorage.setItem('invite', `/t/${code}`);
  }, [isLoggedIn, code]);

  let body;
  if (error) {
    body = (
      <div className="w-full max-w-xs space-y-4 text-center">
        <h1 className="text-xl font-semibold text-text">Table not found</h1>
        <p className="text-text-muted text-sm">{error.message}</p>
        <CodeEntry />
        <Link to="/" className="inline-flex h-11 items-center text-neon-cyan text-sm">Go to the start page</Link>
      </div>
    );
  } else if (!table) {
    body = <Skeleton className="h-64 w-full max-w-xs" aria-busy="true" />;
  } else {
    const full = table.playerCount >= table.maxPlayers && !table.isYourGame;
    body = (
      <>
        <div className="w-full max-w-xs space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-text">{table.hostName}&rsquo;s table</h1>
            <p className="text-text-muted text-sm mt-1">
              Blinds <span className="font-mono tabular-nums">{formatBlinds(table.smallBlindAmount, table.bigBlindAmount)}</span>
            </p>
          </div>
          {table.players.length === 0
            ? <p className="text-text-muted text-sm">Nobody is seated yet.</p>
            : (
              <ul className="space-y-2" aria-label="Players">
                {table.players.map((p) => (
                  <li key={p.name} className="flex items-center gap-3 text-text text-sm">
                    <span className="size-9 rounded-full overflow-hidden flex items-center justify-center bg-surface-elevated border border-border-strong">
                      <PlayerAvatar avatar={p.avatar} name={p.name} />
                    </span>
                    {p.name}{p.isBot && <span className="text-text-dim text-xs">bot</span>}
                  </li>
                ))}
              </ul>
            )}
        </div>
        {full ? <p className="text-text">This table is full.</p>
          : isLoggedIn ? (
            <Button size="lg" className="w-full max-w-xs" onClick={takeSeat}>
              {table.isYourGame ? 'Back to your seat' : 'Take a seat'}
            </Button>
          ) : <SignIn session={session} guestLabel="Take a seat" />}
      </>
    );
  }

  return <main className="min-h-dvh flex flex-col items-center justify-center gap-8 px-4 py-8">{body}</main>;
}
