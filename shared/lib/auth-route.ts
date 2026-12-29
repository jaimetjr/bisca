export type AuthRoute = 'stay' | 'verify-email' | 'leave-auth';

/**
 * Where AuthGuard should send the player, given who they are and where they are.
 *
 * No account means guest, and a guest is never moved: there is no login wall.
 * Someone who opened the login screen on purpose stays there. The only gate left
 * is email verification, for people who did create an account.
 */
export function authRoute({ isSignedIn, emailVerified, segments }: {
  isSignedIn: boolean;
  emailVerified: boolean;
  segments: string[];
}): AuthRoute {
  if (!isSignedIn) return 'stay';
  if (!emailVerified) return segments[1] === 'verify-email' ? 'stay' : 'verify-email';
  return segments[0] === '(auth)' ? 'leave-auth' : 'stay';
}
