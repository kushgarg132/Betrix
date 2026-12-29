import React, { useContext, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthContext } from '@/context/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GUEST_PICTURES } from '@/components/ui/player-avatar';
import GoogleSignInButton from './GoogleSignInButton';
import { cn } from '@/lib/utils';

const KEY = 'guest';
const lastGuest = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

/** Stores the session, then calls onDone. Shared by the sign-in options and the return from Google's page. */
export function useSignIn(onDone) {
  const { login } = useContext(AuthContext);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (getToken) => {
    setError(null); setBusy(true);
    try {
      const { token } = await getToken();
      await login(token);
      onDone();
    } catch (e) {
      setError(e.message || 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return { signIn, busy, error, setError };
}

/**
 * Play as a guest with a name and a picture, or with Google. onGuest hears that the guest way was used;
 * onWatch adds a second guest way in, and hears which one it was.
 */
export default function SignIn({ session, guestLabel, onGuest, onWatch }) {
  const { signIn, busy, error, setError } = session;
  const { guestLogin, googleLogin } = useAuth();
  const [name, setName] = useState(() => lastGuest().name || '');
  const [avatar, setAvatar] = useState(() => lastGuest().avatar || String(1 + Math.floor(Math.random() * GUEST_PICTURES.length)));
  const ready = name.trim().length >= 2;

  const playAsGuest = (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    onGuest?.();
    localStorage.setItem(KEY, JSON.stringify({ name: name.trim(), avatar }));
    signIn(() => guestLogin(name.trim(), avatar));
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <form className="flex flex-col gap-3" onSubmit={playAsGuest}>
        <div className="space-y-1.5">
          <Label htmlFor="guest-name">Your name</Label>
          <Input id="guest-name" value={name} maxLength={16} autoComplete="nickname" 
            onChange={(e) => setName(e.target.value)} />
        </div>
        <fieldset>
          <legend className="sr-only">Your picture</legend>
          <div className="grid grid-cols-6 gap-2">
            {GUEST_PICTURES.map((Picture, i) => {
              const id = String(i + 1);
              return (
                <label key={id} className={cn(
                  'h-11 flex items-center justify-center rounded-full border cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text',
                  avatar === id ? 'border-text bg-seat text-text' : 'border-border text-text-muted hover:text-text')}>
                  <input type="radio" name="avatar" className="sr-only" aria-label={`Picture ${id}`}
                    checked={avatar === id} onChange={() => setAvatar(id)} />
                  <Picture size={20} aria-hidden="true" />
                </label>
              );
            })}
          </div>
        </fieldset>
        <Button type="submit" size="lg" disabled={busy || !ready} onClick={() => onWatch?.(false)}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          {guestLabel}
        </Button>
        {onWatch && (
          <Button type="submit" variant="ghost" disabled={busy || !ready} onClick={() => onWatch(true)}>Just watch</Button>
        )}
      </form>


      <GoogleSignInButton onCredential={(idToken) => signIn(() => googleLogin(idToken))} onError={setError} />

      {error && <p role="alert" className="alert text-sm">{error}</p>}
    </div>
  );
}
