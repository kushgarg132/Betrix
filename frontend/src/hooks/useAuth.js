import { useMutation } from '@apollo/client/react';
import { GOOGLE_LOGIN, GUEST_LOGIN } from '../graphql/mutations';

/**
 * Thin wrappers around the sign-in mutations. Storing the token and loading the user is
 * AuthContext's job; callers hand the returned token to AuthContext's login().
 */
export function useAuth() {
  const [guestLoginMutation] = useMutation(GUEST_LOGIN);
  const [googleLoginMutation] = useMutation(GOOGLE_LOGIN);

  const guestLogin = async (name, avatar) =>
    (await guestLoginMutation({ variables: { name, avatar } })).data.guestLogin;
  // A guest who signs in keeps their seat and results; the server ignores any other token here.
  const googleLogin = async (idToken) =>
    (await googleLoginMutation({ variables: { idToken, guestToken: localStorage.getItem('token') } })).data.googleLogin;

  return { guestLogin, googleLogin };
}
