import { describe, it, expect } from 'vitest';
import { AD_FREE_GAMES, canShowInterstitial, shouldPreloadInterstitial } from '@shared/lib/ad-grace';

describe('ad-free first games', () => {
  it('covers three games', () => {
    expect(AD_FREE_GAMES).toBe(3);
  });

  it('shows no ad after any of the first three games', () => {
    expect([0, 1, 2, 3].map(canShowInterstitial)).toEqual([false, false, false, false]);
  });

  it('allows ads from the fourth finished game on', () => {
    expect([4, 5, 500].map(canShowInterstitial)).toEqual([true, true, true]);
  });

  it('does not load an ad that the next game could not show', () => {
    expect([0, 1, 2].map(shouldPreloadInterstitial)).toEqual([false, false, false]);
  });

  it('has an ad loading during the fourth game', () => {
    expect([3, 4].map(shouldPreloadInterstitial)).toEqual([true, true]);
  });
});
