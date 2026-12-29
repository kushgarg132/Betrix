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
    <div className="bg-surface border border-border rounded-[var(--radius-xl)] p-5 space-y-3">
      <p className="text-text text-sm text-center">{text}</p>
      <GoogleSignInButton onCredential={(idToken) => signIn(() => googleLogin(idToken))} onError={setError} />
      {error && <p role="alert" className="text-danger text-sm text-center">{error}</p>}
    </div>
  );
}
