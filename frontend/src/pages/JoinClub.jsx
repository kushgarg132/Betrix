import React, { useContext, useState } from 'react';
import { Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { CLUB_BY_CODE } from '@/graphql/queries';
import { JOIN_CLUB } from '@/graphql/mutations';
import KeepResults from '@/components/auth/KeepResults';
import { Button } from '@/components/ui/button';
import Lamp from '@/components/ui/lamp';
import { Skeleton } from '@/components/ui/skeleton';

/** What a club link opens. */
export default function JoinClub() {
  const { code } = useParams();
  const { isLoggedIn, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const { data, error } = useQuery(CLUB_BY_CODE, { variables: { code }, fetchPolicy: 'network-only' });
  const [joinClub, { loading }] = useMutation(JOIN_CLUB);
  const [joinError, setJoinError] = useState('');
  const club = data?.clubByCode;
  const signedIn = isLoggedIn && user && !user.roles?.includes('GUEST');

  const join = async () => {
    setJoinError('');
    try {
      const { data: joined } = await joinClub({ variables: { code } });
      navigate(`/club/${joined.joinClub.id}`, { replace: true });
    } catch (e) { setJoinError(e.message); }
  };

  if (error) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4 px-5 pb-16 text-center">
        <h1 className="font-display text-4xl">Club not found</h1>
        <p className="text-text-muted">{error.message}</p>
        <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
      </main>
    );
  }

  return (
    <main className="flex-1 w-full max-w-md mx-auto px-5 pb-12 overflow-x-clip">
      {!club ? <Skeleton className="h-96 w-full" aria-busy="true" /> : (
        <>
          <Lamp className="w-[27rem] max-w-[115vw] left-1/2 -translate-x-1/2">
            <Users className="size-[7em] text-text" strokeWidth={1} aria-hidden="true" />
          </Lamp>
          <h1 className="font-display text-5xl leading-none break-words">{club.name}</h1>
          <p className="text-text-muted mt-3 mb-6">
            {club.memberCount} {club.memberCount === 1 ? 'member' : 'members'}. Every night you play is kept, with a leaderboard.
          </p>
          {club.isMember ? <Button size="lg" className="w-full" onClick={() => navigate(`/club/${club.id}`)}>Open the club</Button>
            : signedIn ? <Button size="lg" className="w-full" onClick={join} disabled={loading}>Join the club</Button>
              : <KeepResults returnTo={`/c/${code}`} onDone={join} text="Members sign in with Google, so their results are kept." />}
          {joinError && <p role="alert" className="alert text-sm mt-3">{joinError}</p>}
        </>
      )}
    </main>
  );
}
