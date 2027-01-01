import type { AdSlot } from './ad-cache';
import {
  InterstitialState,
  isInterstitialDue,
  shouldPreloadInterstitial,
} from './ad-frequency';

/** Storage and SDK come in from useInterstitialAd, so this runs under Node in tests. */
export interface InterstitialDeps {
  slot: Pick<AdSlot, 'isLoaded' | 'ensureLoaded' | 'show'>;
  readMatchesCompleted: () => Promise<number>;
  readState: () => Promise<InterstitialState>;
  writeState: (state: InterstitialState) => Promise<void>;
  /** True when a pass was spent, which takes the place of the ad. */
  consumeSkipPass: () => Promise<boolean>;
  now: () => number;
}

/** Player left the result screen: show an ad if one is due and ready. Never waits for a load. */
export async function runInterstitial(deps: InterstitialDeps): Promise<void> {
  const { slot } = deps;
  const [matches, state] = await Promise.all([deps.readMatchesCompleted(), deps.readState()]);
  const now = deps.now();

  if (!isInterstitialDue(state, matches, now)) {
    // "Play again" keeps the screen mounted, so the load on mount won't rerun.
    if (shouldPreloadInterstitial(state, matches)) slot.ensureLoaded();
    return;
  }

  // isLoaded first, so a pass is never spent on an ad that could not have shown.
  // With nothing loaded, show() returns false and starts a load for next time.
  const used = (slot.isLoaded() && (await deps.consumeSkipPass())) || (await slot.show());
  if (used) await deps.writeState({ lastShownAtMatch: matches, lastShownAt: now });
}
