/**
 * Google sign-in by full-page redirect, for the installed (home screen) app. Google's popup button
 * cannot hand its result back there. Google returns the same ID token in the URL fragment, so the
 * backend's googleLogin mutation is unchanged. `${origin}/` must be listed under "Authorized
 * redirect URIs" on the OAuth client in Google Cloud Console.
 */
const KEY = 'google-redirect';

export const isStandalone = () =>
  window.navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;

const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export function buildRedirectUrl(clientId) {
  const pending = { state: random(), nonce: random() };
  localStorage.setItem(KEY, JSON.stringify(pending));
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${window.location.origin}/`,
    response_type: 'id_token',
    scope: 'openid email profile',
    prompt: 'select_account',
    ...pending,
  })}`;
}

/** Reads the token Google left in the URL, once. Null when this is not a return from Google; throws on failure. */
export function takeRedirectToken() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const idToken = params.get('id_token');
  if (!idToken && !params.get('error')) return null;

  window.history.replaceState(window.history.state, '', window.location.pathname);
  const pending = JSON.parse(localStorage.getItem(KEY) || 'null');
  localStorage.removeItem(KEY);

  // state and nonce tie the token to a sign-in this device started, so a crafted link cannot log
  // someone into another person's account. The backend checks the signature.
  let nonce;
  try {
    nonce = JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).nonce;
  } catch { /* handled below: no nonce, no sign-in */ }
  if (!pending || params.get('state') !== pending.state || nonce !== pending.nonce) {
    throw new Error('Google sign-in failed. Try again.');
  }
  return idToken;
}
