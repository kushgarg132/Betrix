import React, { useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '@/context/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import SignIn, { useSignIn } from '@/components/auth/SignIn';
import CodeEntry from '@/components/lobby/CodeEntry';
import { takeRedirectToken } from '@/lib/googleRedirect';

export default function Home() {
  const { googleLogin } = useAuth();
  const { isLoggedIn } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  // A guest who chose Google is still signed in as the guest when they come back here
  const [returning] = useState(() => /[#&](id_token|error)=/.test(window.location.hash));
  const session = useSignIn(() => {
    // Google's full-page sign-in always returns here, also when it started from an invite
    const invite = sessionStorage.getItem('invite');
    sessionStorage.removeItem('invite');
    navigate(location.state?.from || invite || '/lobby', { replace: true });
  });

  useEffect(() => {
    if (isLoggedIn && !returning) {
      navigate('/lobby', { replace: true });
    }
  }, [isLoggedIn, returning, navigate]);

  // Installed app: back from Google's page with the token in the URL.
  useEffect(() => {
    try {
      const idToken = takeRedirectToken();
      if (idToken) session.signIn(() => googleLogin(idToken));
    } catch (e) {
      session.setError(e.message);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoggedIn && !(returning && session.error)) return null;

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-8 px-4 py-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1
          className="font-display text-5xl font-bold text-neon-cyan neon-flicker"
          style={{ textShadow: 'var(--glow-md)' }}
        >
          BETRIX
        </h1>
        <p className="text-text-muted">Poker nights with your friends. Play money only.</p>
      </div>

      <SignIn session={session} />

      <div className="w-full max-w-xs space-y-2">
        <p className="text-text-muted text-sm">Got a code from a friend?</p>
        <CodeEntry />
      </div>
    </div>
  );
}
