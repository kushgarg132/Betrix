import React, { useContext, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';
import { AuthContext } from '@/context/AuthContext';
import { NIGHT } from '@/graphql/queries';
import { PLAY_AGAIN, SAVE_NIGHT_AS_CLUB } from '@/graphql/mutations';
import PageWrapper from '@/components/layout/PageWrapper';
import KeepResults from '@/components/auth/KeepResults';
import ClubNameForm from '@/components/club/ClubNameForm';
import { nightDate } from '@/components/club/NightList';
import HandHistory from '@/components/poker/HandHistory';
import PokerCard from '@/components/poker/PokerCard';
import Person from '@/components/ui/person';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { HAND_RANK_LABEL } from '@/lib/showdown';
import { cn, formatBlinds, formatNet } from '@/lib/utils';

const length = (night) => {
  const minutes = Math.max(1, Math.round((new Date(night.endedAt) - new Date(night.startedAt)) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

/** The recap of a finished night. */
export default function Night() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const { data, error, refetch } = useQuery(NIGHT, { variables: { id } });
  const [playAgain] = useMutation(PLAY_AGAIN);
  const [saveAsClub] = useMutation(SAVE_NIGHT_AS_CLUB);
  const [opening, setOpening] = useState(false);
  const [everyHand, setEveryHand] = useState(false);
  const night = data?.night;

  if (!night) {
    return (
      <PageWrapper className="max-w-xl">
        {error ? (
          <div className="py-16 text-center space-y-4">
            <h1 className="text-xl font-semibold text-text">You cannot see this night</h1>
            <p className="text-text-muted text-sm">A recap is for the people who played, and for the members of its club.</p>
            <Link to="/lobby" className="inline-flex h-11 items-center text-neon-cyan text-sm">Go to the lobby</Link>
          </div>
        ) : <Skeleton className="h-96 w-full" aria-busy="true" />}
      </PageWrapper>
    );
  }

  const you = night.results.find((r) => r.isYou);
  const headline = !you ? `${night.results[0]?.name} won the night`
    : you.net > 0 ? `You won ${you.net.toLocaleString('en-US')}`
      : you.net < 0 ? `You lost ${(-you.net).toLocaleString('en-US')}` : 'You broke even';

  const again = async () => {
    setOpening(true);
    try {
      const { data: next } = await playAgain({ variables: { nightId: id } });
      navigate(`/game/${next.playAgain.id}`, { state: { sit: true } });
    } catch (e) { toast.error(e.message); setOpening(false); }
  };

  return (
    <PageWrapper className="max-w-xl space-y-8 pb-24">
      <header>
        <p className="text-text-muted text-sm">
          {nightDate(night)}, {length(night)}, {night.hands} {night.hands === 1 ? 'hand' : 'hands'}, blinds {formatBlinds(night.smallBlindAmount, night.bigBlindAmount)}
        </p>
        <h1 className="font-display text-3xl font-bold text-text mt-1">{headline}</h1>
      </header>

      <ol className="divide-y divide-border border-y border-border" aria-label="Results">
        {night.results.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-4 min-h-16 py-2">
            <span className="min-w-0">
              <Person name={r.name} avatar={r.avatar} note={r.isYou ? 'you' : r.isBot && 'bot'} />
              <span className="block pl-12 text-text-muted text-xs">
                Won {r.handsWon} of {r.handsPlayed}, bought in for {r.buyIns.toLocaleString('en-US')}
              </span>
            </span>
            <span className={cn('font-mono tabular-nums text-base', r.net > 0 ? 'text-success' : 'text-text-muted')}>{formatNet(r.net)}</span>
          </li>
        ))}
      </ol>

      <dl className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-text-muted text-sm">Biggest pot, {night.biggestPotBy}</dt>
          <dd className="font-mono tabular-nums text-xl text-text">{night.biggestPot.toLocaleString('en-US')}</dd>
        </div>
        {night.bestHand && (
          <div className="space-y-2">
            <dt className="text-text-muted text-sm">Best hand, {night.bestHandBy}</dt>
            <dd className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-text text-xl">{HAND_RANK_LABEL[night.bestHand.rank]}</span>
              <span className="flex gap-1.5">{night.bestHand.highCards.map((c) => <PokerCard key={c.rank + c.suit} card={c} small />)}</span>
            </dd>
          </div>
        )}
      </dl>

      <div className="space-y-3">
        <Button size="lg" className="w-full" onClick={again} disabled={opening}>Play again</Button>
        <p className="text-text-muted text-sm text-center">Everyone who taps it sits at the same new table.</p>
        <div className="flex justify-center gap-6">
          {night.clubId && <Link to={`/club/${night.clubId}`} className="inline-flex h-11 items-center text-neon-cyan text-sm">Go to the club</Link>}
          <Link to="/lobby" className="inline-flex h-11 items-center text-neon-cyan text-sm">Lobby</Link>
        </div>
      </div>

      <section>
        {everyHand ? <><h2 className="text-lg font-semibold text-text mb-3">Every hand</h2><HandHistory gameId={id} /></>
          : <Button variant="surface" className="w-full" onClick={() => setEveryHand(true)}>Look back at every hand</Button>}
      </section>

      {user?.roles?.includes('GUEST') && <KeepResults returnTo={`/night/${id}`} onDone={() => refetch()} />}

      {night.canSaveAsClub && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-text">Save this group as a club</h2>
          <p className="text-text-muted text-sm">It keeps your nights and a leaderboard. Everyone who is signed in joins now, the others with a link.</p>
          <ClubNameForm action="Save club" onSave={async (name) => {
            const { data: saved } = await saveAsClub({ variables: { nightId: id, name } });
            navigate(`/club/${saved.saveNightAsClub.id}`);
          }} />
        </section>
      )}
    </PageWrapper>
  );
}
