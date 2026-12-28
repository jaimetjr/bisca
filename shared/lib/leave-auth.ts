import { router } from 'expo-router';
import { consumePendingInvite } from './pending-invite';

/**
 * Leave the login / verification screens: back to a parked invite if there is
 * one (see app/join.tsx), otherwise home. `dismissTo` returns to the home screen
 * the player came from instead of stacking a second one on top of it.
 */
export async function leaveAuth(): Promise<void> {
  const invited = await consumePendingInvite();
  if (invited) {
    router.replace({ pathname: '/setup', params: { mode: 'online', roomCode: invited } });
  } else {
    router.dismissTo('/');
  }
}
