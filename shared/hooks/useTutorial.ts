import { useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';

// The name dates from when first launch opened the tutorial. It now records that
// the first-launch question was dealt with. Kept, so that players who already
// use the app are not asked.
const TUTORIAL_SEEN_KEY = '@bisca:tutorial_seen';

export async function markFirstRunDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
  } catch {
    // A failed write only means the question is asked once more.
  }
}

export function useTutorial() {
  const [seen, setSeen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Read again on focus: an invite link can settle this from another screen
  // while home is still mounted underneath.
  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem(TUTORIAL_SEEN_KEY)
      .then((value) => { if (active && value === 'true') setSeen(true); })
      .catch(() => {})
      .finally(() => { if (active) setIsLoaded(true); });
    return () => { active = false; };
  }, []));

  const markSeen = useCallback(async () => {
    setSeen(true);
    await markFirstRunDone();
  }, []);

  return { seen, isLoaded, markSeen };
}
