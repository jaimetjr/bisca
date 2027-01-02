import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Colors from '@/shared/constants/colors';
import { useAuth } from '@shared/hooks/useAuth';
import { markFirstRunDone } from '@shared/hooks/useTutorial';
import { storePendingInvite } from '@/shared/lib/pending-invite';

// Deep-link entry for shared invites — bisca:///join?code=X today, https App
// Links later (see docs/superpowers/specs/2026-07-17-share-invite-links-design.md).
// The recipient goes straight to setup with the join tab preselected and the code
// prefilled; no account needed. The one exception is someone signed in with an
// unverified email: AuthGuard sends them to verification, so we park the code and
// it is resumed afterward (shared/lib/leave-auth.ts).
export default function JoinRedirect() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const { isLoaded: authLoaded, isSignedIn, emailVerified } = useAuth();

  useEffect(() => {
    if (!authLoaded) return;
    const normalized = (code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(normalized)) {
      router.replace('/');
      return;
    }
    // They came to play with a friend: don't quiz them about the rules later.
    void markFirstRunDone();
    if (isSignedIn && !emailVerified) {
      void storePendingInvite(normalized);
    } else {
      router.replace({ pathname: '/setup', params: { mode: 'online', roomCode: normalized } });
    }
  }, [code, authLoaded, isSignedIn, emailVerified]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.backgroundDark, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={Colors.gold} />
    </View>
  );
}
