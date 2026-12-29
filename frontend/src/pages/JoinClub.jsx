import React, { useContext, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { CLUB_BY_CODE } from '@/graphql/queries';
import { JOIN_CLUB } from '@/graphql/mutations';
import KeepResults from '@/components/auth/KeepResults';
import { Button } from '@/components/ui/button';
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

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-xs space-y-6 text-center">
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-text">Club not found</h1>
            <p className="text-text-muted text-sm">{error.message}</p>
            <Link to="/" className="inline-flex h-11 items-center text-neon-cyan text-sm">Go to the start page</Link>
          </>
        ) : !club ? <Skeleton className="h-40 w-full" aria-busy="true" /> : (
          <>
            <div>
              <h1 className="font-display text-2xl font-bold text-text">{club.name}</h1>
              <p className="text-text-muted text-sm mt-1">{club.memberCount} {club.memberCount === 1 ? 'member' : 'members'}</p>
            </div>
            {club.isMember ? <Button size="lg" className="w-full" onClick={() => navigate(`/club/${club.id}`)}>Open the club</Button>
              : signedIn ? <Button size="lg" className="w-full" onClick={join} disabled={loading}>Join the club</Button>
                : <KeepResults returnTo={`/c/${code}`} onDone={join} text="Members sign in with Google, so their results are kept" />}
            {joinError && <p role="alert" className="text-danger text-sm">{joinError}</p>}
          </>
        )}
      </div>
    </main>
  );
}
