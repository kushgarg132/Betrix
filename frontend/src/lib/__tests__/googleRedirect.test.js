import { beforeEach, describe, expect, it } from 'vitest';
import { buildRedirectUrl, takeRedirectToken } from '../googleRedirect';

const jwt = (claims) => `h.${btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`;
const start = () => new URL(buildRedirectUrl('client-1')).searchParams;
const comeBack = (params) => { window.location.hash = new URLSearchParams(params).toString(); };

describe('googleRedirect', () => {
  beforeEach(() => { localStorage.clear(); window.location.hash = ''; });

  it('asks Google for an ID token back at the site root', () => {
    const q = start();
    expect(q.get('response_type')).toBe('id_token');
    expect(q.get('redirect_uri')).toBe(`${window.location.origin}/`);
    expect(q.get('client_id')).toBe('client-1');
  });

  it('returns the token once and clears it from the URL', () => {
    const q = start();
    const token = jwt({ nonce: q.get('nonce'), name: 'a?>~b' });
    comeBack({ id_token: token, state: q.get('state') });
    expect(takeRedirectToken()).toBe(token);
    expect(window.location.hash).toBe('');
    expect(takeRedirectToken()).toBeNull();
  });

  it('refuses a token this device did not ask for', () => {
    comeBack({ id_token: jwt({ nonce: 'n' }), state: 's' });
    expect(takeRedirectToken).toThrow('Google sign-in failed');
    let q = start();
    comeBack({ id_token: jwt({ nonce: q.get('nonce') }), state: 'other' });
    expect(takeRedirectToken).toThrow('Google sign-in failed');
    q = start();
    comeBack({ id_token: jwt({ nonce: 'other' }), state: q.get('state') });
    expect(takeRedirectToken).toThrow('Google sign-in failed');
  });

  it('reports a cancelled sign-in and ignores a normal visit', () => {
    expect(takeRedirectToken()).toBeNull();
    const q = start();
    comeBack({ error: 'access_denied', state: q.get('state') });
    expect(takeRedirectToken).toThrow('Google sign-in failed');
  });
});
