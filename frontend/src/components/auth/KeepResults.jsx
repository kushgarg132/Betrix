import React, { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useSignIn } from './SignIn';
import GoogleSignInButton from './GoogleSignInButton';

/**
 * Google sign-in for someone who is already playing as a guest: their seat and results move along.
 * returnTo is where Google's full-page sign-in brings them back to (see Home).
 */
export default function KeepResults({ returnTo, onDone = () => {}, text = 'Sign in with Google to keep your results' }) {
  const { googleLogin } = useAuth();
  const { signIn, error, setError } = useSignIn(() => { sessionStorage.removeItem('invite'); onDone(); });

  useEffect(() => {
    sessionStorage.setItem('invite', returnTo);
    return () => sessionStorage.removeItem('invite');
  }, [returnTo]);

  return (
    <div className="bg-surface-warm rounded-[var(--radius-xl)] p-6 space-y-4">
      <p className="text-center">{text}</p>
      <GoogleSignInButton onCredential={(idToken) => signIn(() => googleLogin(idToken))} onError={setError} />
      {error && <p role="alert" className="alert text-sm">{error}</p>}
    </div>
  );
}
