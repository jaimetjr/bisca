import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCalendars, getLocales } from 'expo-localization';
import { getApiUrl } from '../../query-client';
import { getAppVersion } from '../app-version';
import { createTracker } from './tracker';
import type { AppEvent } from './events';
import { isTrackingAllowed } from './region';

const SEND_TIMEOUT_MS = 10_000;

/** Random and tied to nothing. Not for secrets: Math.random is predictable. */
export function randomId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

const tracker = createTracker({
  storage: AsyncStorage,
  newId: randomId,
  now: Date.now,
  isAllowed: () => {
    try {
      return isTrackingAllowed(
        getLocales()[0]?.regionCode ?? null,
        getCalendars()[0]?.timeZone ?? null,
      );
    } catch {
      return false;
    }
  },
  send: async (batch) => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), SEND_TIMEOUT_MS);
    try {
      const res = await fetch(`${getApiUrl()}api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...batch, appVersion: getAppVersion() }),
        signal: abort.signal,
      });
      if (res.ok) return 'accepted';
      return res.status === 400 ? 'refused' : 'retry';
    } finally {
      clearTimeout(timer);
    }
  },
});

export function track(event: AppEvent): void {
  void tracker.track(event);
}

/** Counts today as a day the app was used, and sends anything still waiting. */
export function trackAppOpen(): void {
  const d = new Date();
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  void tracker.trackDaily({ name: 'app_open', props: {} }, day);
}
