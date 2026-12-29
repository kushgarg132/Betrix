import React, { useContext, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthContext } from '@/context/AuthContext';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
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

/** Play as a guest with a name and a picture, or with Google. onWatch adds a second way in, and hears which one was used. */
export default function SignIn({ session, guestLabel = 'Play as guest', onWatch }) {
  const { signIn, busy, error, setError } = session;
  const { guestLogin, googleLogin } = useAuth();
  const [name, setName] = useState(() => lastGuest().name || '');
  const [avatar, setAvatar] = useState(() => lastGuest().avatar || String(1 + Math.floor(Math.random() * GUEST_PICTURES.length)));
  const ready = name.trim().length >= 2;

  const playAsGuest = (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    localStorage.setItem(KEY, JSON.stringify({ name: name.trim(), avatar }));
    signIn(() => guestLogin(name.trim(), avatar));
  };

  return (
    <div className="w-full max-w-xs flex flex-col gap-3">
      <form className="flex flex-col gap-3" onSubmit={playAsGuest}>
        <div className="space-y-1.5">
          <Label htmlFor="guest-name">Your name</Label>
          <Input id="guest-name" value={name} maxLength={16} autoComplete="nickname" className="h-11"
            onChange={(e) => setName(e.target.value)} />
        </div>
        <fieldset>
          <legend className="sr-only">Your picture</legend>
          <div className="grid grid-cols-6 gap-1.5">
            {GUEST_PICTURES.map((Picture, i) => {
              const id = String(i + 1);
              return (
                <label key={id} className={cn(
                  'h-11 flex items-center justify-center rounded-[var(--radius)] border cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neon-cyan',
                  avatar === id ? 'border-neon-cyan bg-neon-cyan/10 text-neon-cyan' : 'border-border text-text-muted hover:text-text')}>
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

      <div className="flex items-center gap-3 text-text-dim text-xs">
        <Separator className="flex-1 w-auto" /> or <Separator className="flex-1 w-auto" />
      </div>

      <GoogleSignInButton onCredential={(idToken) => signIn(() => googleLogin(idToken))} onError={setError} />

      {error && <p role="alert" className="text-danger text-sm text-center">{error}</p>}
    </div>
  );
}
