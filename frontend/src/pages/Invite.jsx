import React, { useContext, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { TABLE_BY_CODE } from '@/graphql/queries';
import SignIn, { useSignIn } from '@/components/auth/SignIn';
import CodeEntry from '@/components/lobby/CodeEntry';
import Person from '@/components/ui/person';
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
  const full = !!table && table.playerCount >= table.maxPlayers && !table.isYourGame;
  const watching = useRef(false);
  const enter = (watch) => navigate(`/game/${table.id}`, { state: watch ? { watch: true } : { sit: true } });
  const session = useSignIn(() => { sessionStorage.removeItem('invite'); enter(full || watching.current); });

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
                  <li key={p.name}><Person name={p.name} avatar={p.avatar} note={p.isBot && 'bot'} /></li>
                ))}
              </ul>
            )}
        </div>
        {full && <p className="text-text">This table is full.</p>}
        {!isLoggedIn ? (
          <SignIn session={session} guestLabel={full ? 'Just watch' : 'Take a seat'}
            onWatch={full ? undefined : (watch) => { watching.current = watch; }} />
        ) : (
          <div className="w-full max-w-xs flex flex-col gap-2">
            {!full && <Button size="lg" onClick={() => enter(false)}>{table.isYourGame ? 'Back to your seat' : 'Take a seat'}</Button>}
            {!table.isYourGame && <Button variant="ghost" onClick={() => enter(true)}>Just watch</Button>}
          </div>
        )}
      </>
    );
  }

  return <main className="min-h-dvh flex flex-col items-center justify-center gap-8 px-4 py-8">{body}</main>;
}
