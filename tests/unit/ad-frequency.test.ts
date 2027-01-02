import { describe, it, expect } from 'vitest';
import {
  EMPTY_INTERSTITIAL_STATE,
  isInterstitialDue,
  parseInterstitialState,
  shouldPreloadInterstitial,
} from '@shared/lib/ad-frequency';

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const shownAt = (match: number, at = NOW) => ({ lastShownAtMatch: match, lastShownAt: at });

describe('first interstitial', () => {
  it('never shows after matches 1 to 5', () => {
    const due = [0, 1, 2, 3, 4, 5].map((m) => isInterstitialDue(EMPTY_INTERSTITIAL_STATE, m, NOW));
    expect(due).toEqual([false, false, false, false, false, false]);
  });

  it('is allowed after match 6, and later if no ad was ready then', () => {
    expect(isInterstitialDue(EMPTY_INTERSTITIAL_STATE, 6, NOW)).toBe(true);
    expect(isInterstitialDue(EMPTY_INTERSTITIAL_STATE, 7, NOW)).toBe(true);
  });
});

describe('gap between interstitials', () => {
  it('needs 3 more completed matches, however much time has passed', () => {
    const later = NOW + 24 * 60 * MINUTE;
    expect([6, 7, 8, 9].map((m) => isInterstitialDue(shownAt(6), m, later))).toEqual([
      false, false, false, true,
    ]);
  });

  it('needs 5 minutes, however many matches were played', () => {
    expect(isInterstitialDue(shownAt(6), 20, NOW + 5 * MINUTE - 1)).toBe(false);
    expect(isInterstitialDue(shownAt(6), 20, NOW + 5 * MINUTE)).toBe(true);
  });
});

describe('device clock changes', () => {
  it('ignores the time rule when the clock moved back before the last ad', () => {
    expect(isInterstitialDue(shownAt(6), 9, NOW - 365 * 24 * 60 * MINUTE)).toBe(true);
  });

  it('still needs 3 matches when the clock moved back', () => {
    expect(isInterstitialDue(shownAt(6), 8, NOW - 60 * MINUTE)).toBe(false);
  });

  it('still needs 3 matches when the clock jumped forward', () => {
    expect(isInterstitialDue(shownAt(6), 8, NOW + 365 * 24 * 60 * MINUTE)).toBe(false);
  });
});

describe('preloading', () => {
  it('starts only when the next finished match could show an ad', () => {
    expect([3, 4, 5, 6].map((m) => shouldPreloadInterstitial(EMPTY_INTERSTITIAL_STATE, m))).toEqual([
      false, false, true, true,
    ]);
    expect([6, 7, 8].map((m) => shouldPreloadInterstitial(shownAt(6), m))).toEqual([
      false, false, true,
    ]);
  });
});

describe('saved state', () => {
  it('survives being written and read back', () => {
    expect(parseInterstitialState(JSON.stringify(shownAt(6)))).toEqual(shownAt(6));
  });

  it.each([null, '', '{broken', 'null', '[]', '{"lastShownAt":"x","lastShownAtMatch":null}'])(
    'starts empty from %j',
    (raw) => {
      expect(parseInterstitialState(raw)).toEqual(EMPTY_INTERSTITIAL_STATE);
    },
  );
});
