import React, { useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import { AuthContext } from '@/context/AuthContext';
import { GET_GAMES, MY_CLUBS, MY_NIGHTS } from '@/graphql/queries';
import { useAuth } from '@/hooks/useAuth';
import SignIn, { useSignIn } from '@/components/auth/SignIn';
import LastNight from '@/components/club/LastNight';
import LiveTable from '@/components/club/LiveTable';
import CodeEntry from '@/components/lobby/CodeEntry';
import GameCard from '@/components/lobby/GameCard';
import { useCreateTable } from '@/components/lobby/useCreateTable';
import PokerCard from '@/components/poker/PokerCard';
import { Button } from '@/components/ui/button';
import Lamp from '@/components/ui/lamp';
import { takeRedirectToken } from '@/lib/googleRedirect';

export default function Home() {
  const { googleLogin } = useAuth();
  const { isLoggedIn, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const starting = useRef(false); // a guest signed in by pressing "Start a night"

  const isMember = isLoggedIn && !!user && !user.roles?.includes('GUEST');
  const { data } = useQuery(GET_GAMES, { skip: !isLoggedIn, pollInterval: 30000 });
  const { data: clubData } = useQuery(MY_CLUBS, { skip: !isMember, pollInterval: 30000 });
  const { data: nightData } = useQuery(MY_NIGHTS, { skip: !isLoggedIn });
  const clubs = (isMember && clubData?.myClubs) || [];
  const { openCreate, createModal } = useCreateTable(clubs);

  const session = useSignIn(() => {
    // Google's full-page sign-in always returns here, also when it started from an invite
    const back = location.state?.from || sessionStorage.getItem('invite');
    sessionStorage.removeItem('invite');
    if (back) navigate(back, { replace: true });
    else if (starting.current) openCreate();
  });

  // Installed app: back from Google's page with the token in the URL. A guest who chose Google is
  // still signed in as the guest at this point.
  useEffect(() => {
    try {
      const idToken = takeRedirectToken();
      if (idToken) session.signIn(() => googleLogin(idToken));
    } catch (e) {
      session.setError(e.message);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const live = clubs.flatMap((c) => c.liveTables);
  const inClub = new Set(live.map((t) => t.id));
  const games = ((isLoggedIn && data?.games) || []).filter((g) => !inClub.has(g.id))
    .sort((a, b) => Number(b.isYourGame) - Number(a.isYourGame));
  const lastNight = isLoggedIn && nightData?.myNights?.[0];
  const waiting = live.length > 0 || games[0]?.isYourGame; // a table that is yours to go to comes before a new one

  return (
    <main className="flex-1 flex flex-col overflow-x-clip">
      <div className="flex-1 w-full max-w-[90rem] mx-auto px-5 lg:px-16 grid grid-cols-[minmax(0,1fr)] content-start short:grid-cols-2 short:gap-6 lg:content-center lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-center pb-10">
        <div className="short:order-last lg:order-last lg:self-start lg:-mr-16">
          <Lamp className="w-[min(27rem,115vw,52dvh)] left-1/2 -translate-x-1/2 -mt-5 -mb-[min(3.25rem,5.5dvh)] short:left-0 short:translate-x-0 short:w-full short:m-0 lg:left-0 lg:translate-x-0 lg:w-full lg:m-0">
            <div aria-hidden="true" className="flex">
              <PokerCard fan size="none" className="w-[9.2em] rounded-[1em] -rotate-8 translate-x-[0.6em]" card={{ rank: 'ACE', suit: 'SPADES' }} />
              <PokerCard size="none" className="w-[9.2em] rounded-[1em] rotate-8 -translate-x-[0.6em]" card={{ rank: 'KING', suit: 'HEARTS' }} />
            </div>
          </Lamp>
        </div>

        <div className="relative w-full max-w-md mx-auto lg:mx-0 lg:max-w-none">
          <h1 className="font-display text-[clamp(2.4rem,12.4vw,3.2rem)] lg:text-[clamp(3.6rem,6.2vw,5.6rem)] leading-none text-text">
            <span className="block whitespace-nowrap">The lamp is on.</span> Take a seat.
          </h1>
          <p className="hidden lg:block mt-7 max-w-md text-lg text-text-muted">
            Start a table, send the link, and your friends are playing in seconds. Play money only.
          </p>
          <div className="mt-6 lg:mt-9 space-y-3 lg:max-w-md">
            {isLoggedIn ? (
              <>
                {live.map((t, i) => <LiveTable key={t.id} table={t} primary={i === 0} />)}
                <Button size="lg" variant={waiting ? 'surface' : 'default'} className="w-full" onClick={openCreate}>Start a night</Button>
                <CodeEntry />
                {session.error && <p role="alert" className="alert text-sm">{session.error}</p>}
              </>
            ) : (
              <>
                <SignIn session={session} guestLabel="Start a night" onGuest={() => { starting.current = true; }} />
                <div className="pt-3 space-y-2">
                  <p className="text-text-muted text-sm">Got a code from a friend?</p>
                  <CodeEntry />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {(games.length > 0 || lastNight) && (
        <div className="bg-surface border-t border-border">
          <div className="w-full max-w-[90rem] mx-auto px-5 lg:px-16 py-8 lg:py-12 space-y-10">
            {games.length > 0 && (
              <section>
                <h2 className="font-display text-2xl text-text mb-2">Open tables</h2>
                <ul className="divide-y divide-border lg:grid lg:grid-cols-2 lg:gap-x-12 lg:divide-y-0">
                  {games.map((game) => (
                    <li key={game.id}>
                      <GameCard game={game} primary={game.isYourGame && !live.length}
                        onJoin={() => navigate(`/game/${game.id}`, { state: { sit: true } })} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {lastNight && <LastNight night={lastNight} club={clubs.find((c) => c.id === lastNight.clubId)} />}
          </div>
        </div>
      )}
      {createModal}
    </main>
  );
}
