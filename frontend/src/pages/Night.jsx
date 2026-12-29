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
import Figure from '@/components/ui/figure';
import Lamp from '@/components/ui/lamp';
import Person from '@/components/ui/person';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { describeHand, layOut } from '@/lib/handName';
import { cn, formatBlinds } from '@/lib/utils';

const length = (night) => {
  const minutes = Math.max(1, Math.round((new Date(night.endedAt) - new Date(night.startedAt)) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

// Five cards held as a hand
const FAN = ['-rotate-12 translate-y-[1.4em] -mr-[2.4em]', '-rotate-6 translate-y-[0.3em] -mr-[2.4em]', '-mr-[2.4em]', 'rotate-6 translate-y-[0.3em] -mr-[2.4em]', 'rotate-12 translate-y-[1.4em]'];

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
      <PageWrapper>
        {error ? (
          <div className="py-16 text-center space-y-4">
            <h1 className="font-display text-4xl">You cannot see this night</h1>
            <p className="text-text-muted">A recap is for the people who played, and for the members of its club.</p>
            <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4 decoration-border-strong hover:decoration-text">Go home</Link>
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

  const winner = night.results[0]?.net > 0 ? night.results[0] : null;
  const row = 'inline-flex min-h-11 items-center text-sm underline underline-offset-4 decoration-border-strong hover:decoration-text';

  return (
    <main className="flex-1 w-full max-w-[90rem] mx-auto px-5 lg:px-16 pt-4 lg:pt-8 pb-16 overflow-x-clip">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-x-16 gap-y-12 items-start">
        <div>
          <p className="text-text-muted text-[0.9375rem]">
            {nightDate(night)}. {length(night)}, {night.hands} {night.hands === 1 ? 'hand' : 'hands'}, blinds {formatBlinds(night.smallBlindAmount, night.bigBlindAmount)}.
          </p>
          <h1 className="figure text-[clamp(2.75rem,12.5vw,4.5rem)] lg:text-[clamp(3.5rem,5.6vw,5.5rem)] leading-none mt-2 lg:-mr-16 break-words">{headline}</h1>

          <ol className="border-t border-border mt-7 lg:mt-10" aria-label="Results">
            {night.results.map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-4 min-h-18 lg:min-h-21 py-2.5 border-b border-border">
                <Person name={r.name} isYou={r.isYou} avatar={r.avatar} note={r.isBot && 'bot'}
                  detail={`Won ${r.handsWon} of ${r.handsPlayed}, in for ${r.buyIns.toLocaleString('en-US')}`} />
                <Figure net value={r.net} className="text-2xl lg:text-4xl leading-none" />
              </li>
            ))}
          </ol>

          <div className="mt-7 flex flex-wrap gap-2.5">
            <Button size="lg" className="max-sm:w-full" onClick={again} disabled={opening}>Play again</Button>
            {!everyHand && night.hands > 0 && <Button size="lg" variant="surface" className="max-sm:w-full" onClick={() => setEveryHand(true)}>Look back at every hand</Button>}
          </div>
          <p className="text-text-muted text-sm mt-4">Everyone who picks Play again sits at the same new table.</p>
          <div className="flex gap-6 mt-1">
            {night.clubId && <Link to={`/club/${night.clubId}`} className={row}>Go to the club</Link>}
            <Link to="/" className={row}>Home</Link>
          </div>
        </div>

        {(night.bestHand || winner) && (
          <section className="max-lg:-mx-5 lg:-mt-8 xl:-mr-16 max-lg:border-t max-lg:border-border max-lg:overflow-clip">
            <Lamp className="w-[min(27rem,115vw)] sm:w-[32rem] lg:w-full left-1/2 -translate-x-1/2">
              {night.bestHand ? (
                <div className="flex">
                  {layOut(night.bestHand.highCards).map((c, i) => (
                    <PokerCard key={c.rank + c.suit} card={c} fan size="none" delay={0.2 + i * 0.08} className={cn('w-[8em] rounded-[0.9em]', FAN[i])} />
                  ))}
                </div>
              ) : (
                <p className="text-center text-text pb-[2em]">
                  <span className="block font-display text-[4.6em] leading-tight max-w-[7.5em] truncate">{winner.isYou ? 'You' : winner.name}</span>
                  <span className="block text-[max(14px,1.6em)]">won the night</span>
                </p>
              )}
            </Lamp>
            <div className="text-center px-4 mt-1">
              {night.bestHand && <h2 className="font-display text-3xl lg:text-[2.6rem] leading-tight">{describeHand(night.bestHand)}</h2>}
              <p className="text-text-muted mt-2">
                {night.bestHand && `Best hand of the night, by ${night.bestHandBy}. `}
                {night.biggestPotBy && `The biggest pot was ${night.biggestPot.toLocaleString('en-US')}, won by ${night.biggestPotBy}.`}
              </p>
            </div>
          </section>
        )}
      </div>

      <div className="max-w-xl mt-14 space-y-12 empty:hidden">
        {everyHand && <section><h2 className="font-display text-3xl mb-3">Every hand</h2><HandHistory gameId={id} /></section>}
        {user?.roles?.includes('GUEST') && <KeepResults returnTo={`/night/${id}`} onDone={() => refetch()} />}
        {night.canSaveAsClub && (
          <section className="space-y-3">
            <h2 className="font-display text-3xl">Save this group as a club</h2>
            <p className="text-text-muted">It keeps your nights and a leaderboard. Everyone who is signed in joins now, the others with a link.</p>
            <ClubNameForm action="Save club" onSave={async (name) => {
              const { data: saved } = await saveAsClub({ variables: { nightId: id, name } });
              navigate(`/club/${saved.saveNightAsClub.id}`);
            }} />
          </section>
        )}
      </div>
    </main>
  );
}
