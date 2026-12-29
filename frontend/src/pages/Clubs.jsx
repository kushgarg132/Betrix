import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { MY_CLUBS } from '@/graphql/queries';
import { CREATE_CLUB } from '@/graphql/mutations';
import KeepResults from '@/components/auth/KeepResults';
import ClubNameForm from '@/components/club/ClubNameForm';
import PageWrapper from '@/components/layout/PageWrapper';
import { Drawing } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';

export default function Clubs() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const isGuest = !!user?.roles?.includes('GUEST');
  const { data, loading } = useQuery(MY_CLUBS, { skip: isGuest || !user, pollInterval: 30000 });
  const [createClub] = useMutation(CREATE_CLUB);
  const clubs = data?.myClubs || [];

  return (
    <PageWrapper className="max-w-[90rem] space-y-10 *:max-w-xl">
      <header className="space-y-2">
        <h1 className="font-display text-4xl lg:text-5xl">Clubs</h1>
        <p className="text-text-muted max-w-prose">A club is your usual group. It keeps every night, who won, and a leaderboard.</p>
      </header>

      {isGuest ? <KeepResults returnTo="/clubs" text="Sign in with Google to start a club. The results you have as a guest come with you." />
        : loading && !data ? <Skeleton className="h-24 w-full" aria-busy="true" />
          : (
            <>
              {clubs.length > 0 && (
                <ul className="divide-y divide-border border-y border-border">
                  {clubs.map((c) => (
                    <li key={c.id}>
                      <Link to={`/club/${c.id}`} className="group flex items-center justify-between gap-4 min-h-20 py-3">
                        <span className="min-w-0 font-display text-2xl break-words underline underline-offset-4 decoration-transparent group-hover:decoration-border-strong">{c.name}</span>
                        <span className="shrink-0 text-sm text-text-muted">
                          {c.liveTables.length > 0 ? <span className="rounded-full bg-surface-warm px-3 py-1.5 text-text">Playing now</span>
                            : `${c.members.length} ${c.members.length === 1 ? 'member' : 'members'}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <section className="space-y-3">
                {clubs.length === 0 && <Drawing name="club" className="w-60 mb-8" />}
                <h2 className="font-semibold">{clubs.length > 0 ? 'Start another club' : 'Start your first club'}</h2>
                <ClubNameForm action="Start club" onSave={async (name) => {
                  const { data: made } = await createClub({ variables: { name } });
                  navigate(`/club/${made.createClub.id}`);
                }} />
              </section>
            </>
          )}
    </PageWrapper>
  );
}
