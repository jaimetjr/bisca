import {
  FIRST_INTERSTITIAL_AFTER_MATCH,
  MATCHES_BETWEEN_INTERSTITIALS,
  MIN_MS_BETWEEN_INTERSTITIALS,
} from '@shared/constants/ads';

/** The last ad slot used, whether by an ad or by a skip pass. */
export interface InterstitialState {
  /** Completed-match count at that moment. */
  lastShownAtMatch: number | null;
  /** Epoch ms, from the device clock. */
  lastShownAt: number | null;
}

export const EMPTY_INTERSTITIAL_STATE: InterstitialState = {
  lastShownAtMatch: null,
  lastShownAt: null,
};

function enoughMatches(state: InterstitialState, matchesCompleted: number): boolean {
  if (matchesCompleted < FIRST_INTERSTITIAL_AFTER_MATCH) return false;
  if (state.lastShownAtMatch === null) return true;
  return matchesCompleted - state.lastShownAtMatch >= MATCHES_BETWEEN_INTERSTITIALS;
}

function enoughTime(state: InterstitialState, now: number): boolean {
  if (state.lastShownAt === null) return true;
  const elapsed = now - state.lastShownAt;
  // Negative means the device clock was moved back. Waiting for it to catch up
  // could block ads for years; the match gap still limits them.
  return elapsed < 0 || elapsed >= MIN_MS_BETWEEN_INTERSTITIALS;
}

/** `matchesCompleted` includes the match that just ended. */
export function isInterstitialDue(
  state: InterstitialState,
  matchesCompleted: number,
  now: number,
): boolean {
  return enoughMatches(state, matchesCompleted) && enoughTime(state, now);
}

/** Whether the match being played now could end with an ad, so loading one is not a waste. */
export function shouldPreloadInterstitial(
  state: InterstitialState,
  matchesCompleted: number,
): boolean {
  return enoughMatches(state, matchesCompleted + 1);
}

/** Reads the saved state; anything missing or damaged counts as "never shown". */
export function parseInterstitialState(raw: string | null): InterstitialState {
  if (!raw) return EMPTY_INTERSTITIAL_STATE;
  try {
    const saved = JSON.parse(raw) as Partial<InterstitialState> | null;
    const number = (value: unknown) => (typeof value === 'number' ? value : null);
    return {
      lastShownAtMatch: number(saved?.lastShownAtMatch),
      lastShownAt: number(saved?.lastShownAt),
    };
  } catch {
    return EMPTY_INTERSTITIAL_STATE;
  }
}
