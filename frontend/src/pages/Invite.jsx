import React, { useContext, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { TABLE_BY_CODE } from '@/graphql/queries';
import SignIn, { useSignIn } from '@/components/auth/SignIn';
import CodeEntry from '@/components/lobby/CodeEntry';
import SmallTable from '@/components/lobby/SmallTable';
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
      <div className="space-y-4">
        <h1 className="font-display text-4xl">Table not found</h1>
        <p className="text-text-muted">{error.message}</p>
        <CodeEntry />
        <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
      </div>
    );
  } else if (!table) {
    body = <Skeleton className="h-96 w-full" aria-busy="true" />;
  } else {
    body = (
      <>
        <SmallTable players={table.players}>
          <span className="figure text-3xl sm:text-4xl">{formatBlinds(table.smallBlindAmount, table.bigBlindAmount)}</span>
          <span className="text-text-muted text-sm">blinds</span>
        </SmallTable>
        <div className="mt-4 mb-6">
          <h1 className="font-display text-4xl sm:text-5xl leading-none break-words">{table.hostName}&rsquo;s table</h1>
          <p className="text-text-muted mt-3">
            {full ? 'This table is full. You can still watch.' : table.players.length === 0 ? 'Nobody is seated yet. Play money only.'
              : `${table.playerCount} of ${table.maxPlayers} seats taken. Play money only.`}
          </p>
        </div>
        {!isLoggedIn ? (
          <SignIn session={session} guestLabel={full ? 'Just watch' : 'Take a seat'}
            onWatch={full ? undefined : (watch) => { watching.current = watch; }} />
        ) : (
          <div className="flex flex-col gap-2">
            {!full && <Button size="lg" onClick={() => enter(false)}>{table.isYourGame ? 'Back to your seat' : 'Take a seat'}</Button>}
            {!table.isYourGame && <Button size="lg" variant={full ? 'default' : 'ghost'} onClick={() => enter(true)}>Just watch</Button>}
          </div>
        )}
      </>
    );
  }

  return <main className="flex-1 w-full max-w-md mx-auto px-5 pt-4 pb-12 lg:pt-8">{body}</main>;
}
