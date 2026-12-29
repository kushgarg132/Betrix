import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { Plus } from 'lucide-react';
import { AuthContext } from '@/context/AuthContext';
import { GET_GAMES, MY_CLUBS, MY_NIGHTS } from '@/graphql/queries';
import { CREATE_CLUB } from '@/graphql/mutations';
import PageWrapper from '@/components/layout/PageWrapper';
import ClubNameForm from '@/components/club/ClubNameForm';
import LiveTable from '@/components/club/LiveTable';
import NightList from '@/components/club/NightList';
import GameCard from '@/components/lobby/GameCard';
import CodeEntry from '@/components/lobby/CodeEntry';
import EmptyLobbyState from '@/components/lobby/EmptyLobbyState';
import { useCreateTable } from '@/components/lobby/useCreateTable';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export default function GameLobby() {
  const { user } = useContext(AuthContext) || {};
  const navigate = useNavigate();
  const isMember = !!user && !user.roles?.includes('GUEST');
  const [naming, setNaming] = useState(false);

  const { data, loading } = useQuery(GET_GAMES, { pollInterval: 30000 });
  const { data: clubData } = useQuery(MY_CLUBS, { skip: !isMember, pollInterval: 30000 });
  const { data: nightData } = useQuery(MY_NIGHTS, { skip: !user });
  const [createClub] = useMutation(CREATE_CLUB);

  const clubs = clubData?.myClubs || [];
  const nights = nightData?.myNights || [];
  const { openCreate, createModal } = useCreateTable(clubs);
  const live = clubs.flatMap((c) => c.liveTables);
  const inClub = new Set(live.map((t) => t.id));
  const games = (data?.games || []).filter((g) => !inClub.has(g.id))
    .sort((a, b) => Number(b.isYourGame) - Number(a.isYourGame));

  return (
    <PageWrapper className="space-y-8 pb-40">
      <div>
        <h1 className="font-display text-2xl font-bold text-text mb-4">Lobby</h1>
        <div className="max-w-sm"><CodeEntry /></div>
      </div>

      {isMember && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-text">Your clubs</h2>
          {live.map((t) => <LiveTable key={t.id} table={t} />)}
          <div className="flex gap-2 flex-wrap">
            {clubs.map((c) => (
              <Link key={c.id} to={`/club/${c.id}`}
                className="inline-flex items-center min-h-11 px-4 rounded-[var(--radius)] border border-border-strong bg-surface-elevated text-text text-sm hover:border-neon-cyan/40">
                {c.name}
              </Link>
            ))}
            {!naming && <Button variant="ghost" onClick={() => setNaming(true)}>Start a club</Button>}
          </div>
          {naming && (
            <div className="max-w-sm">
              <ClubNameForm action="Start club" onSave={async (name) => {
                const { data: made } = await createClub({ variables: { name } });
                navigate(`/club/${made.createClub.id}`);
              }} />
            </div>
          )}
        </section>
      )}

      {loading && !data ? (
        <div className="grid gap-2 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : games.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-text">Open tables</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {games.map((game) => (
              <li key={game.id}>
                <GameCard game={game} onJoin={() => navigate(`/game/${game.id}`, { state: { sit: true } })} />
              </li>
            ))}
          </ul>
        </section>
      ) : live.length === 0 && nights.length === 0 && <EmptyLobbyState onCreate={openCreate} />}

      {nights.length > 0 && (
        <section className="space-y-3 max-w-2xl">
          <h2 className="text-lg font-semibold text-text">Your nights</h2>
          <NightList nights={nights} />
        </section>
      )}

      <Button onClick={openCreate} size="lg" className="glow-cyan fixed right-4 bottom-20 lg:bottom-6 z-30 gap-2" aria-label="Create table">
        <Plus size={18} />
        Create table
      </Button>
      {createModal}
    </PageWrapper>
  );
}
