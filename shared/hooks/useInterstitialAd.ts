import { useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { InterstitialAd, AdEventType, TestIds } from 'react-native-google-mobile-ads';
import { reportAdLoadError, reportAdGiveUp } from '@shared/lib/ad-monitoring';
import { createAdSlot } from '@shared/lib/ad-cache';
import { adsReady } from '@shared/lib/ads-ready';
import {
  EMPTY_INTERSTITIAL_STATE,
  InterstitialState,
  parseInterstitialState,
  shouldPreloadInterstitial,
} from '@shared/lib/ad-frequency';
import { runInterstitial } from '@shared/lib/interstitial-flow';
import { useRewards } from './useRewards';
import { readGamesCompleted } from './useReviewPrompt';

const AD_UNIT_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : Platform.select({
      ios: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_IOS,
      android: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID,
    }) ?? TestIds.INTERSTITIAL;

// App-wide: a loaded interstitial survives game-screen remounts (see ad-cache.ts).
// No requestNonPersonalizedAdsOnly: the UMP consent answer decides per player.
const slot = createAdSlot({
  create: () => InterstitialAd.createForAdRequest(AD_UNIT_ID),
  events: {
    loaded: AdEventType.LOADED,
    opened: AdEventType.OPENED,
    closed: AdEventType.CLOSED,
    error: AdEventType.ERROR,
  },
  ready: adsReady,
  onLoadError: (error) => reportAdLoadError('interstitial', error),
  onGiveUp: (error) => reportAdGiveUp('interstitial', error),
});

const STATE_KEY = '@bisca:interstitial';

async function readState(): Promise<InterstitialState> {
  try {
    return parseInterstitialState(await AsyncStorage.getItem(STATE_KEY));
  } catch {
    return EMPTY_INTERSTITIAL_STATE;
  }
}

async function writeState(state: InterstitialState): Promise<void> {
  try {
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Never let storage break leaving the result screen.
  }
}

/**
 * Keeps an interstitial loaded when one could be due, and exposes:
 * - showAd(): call when the player leaves the result screen. Shows an ad if the
 *   frequency rules allow it (see ad-frequency.ts) and resolves once it is on
 *   screen, or straight away when there is none.
 * - whenAdClosed(): resolves once no ad is covering the app.
 *
 * `disabled` (premium, practice) and web never load or show anything.
 */
export function useInterstitialAd({ disabled }: { disabled: boolean }) {
  const enabled = !disabled && Platform.OS !== 'web';
  const { consumeSkipPass } = useRewards();

  useEffect(() => {
    if (!enabled) return;
    void Promise.all([readState(), readGamesCompleted()]).then(([state, matches]) => {
      if (shouldPreloadInterstitial(state, matches)) slot.ensureLoaded();
    });
  }, [enabled]);

  const showAd = useCallback(async () => {
    if (!enabled) return;
    await runInterstitial({
      slot,
      readMatchesCompleted: readGamesCompleted,
      readState,
      writeState,
      consumeSkipPass,
      now: Date.now,
    });
  }, [enabled, consumeSkipPass]);

  return { showAd, whenAdClosed: slot.whenClosed };
}
