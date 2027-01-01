import { describe, it, expect } from 'vitest';
import eas from '../../eas.json';

const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const profiles = Object.entries(eas.build) as [
  string,
  { extends?: string; env?: Record<string, string> },
][];
const adIds = (env: Record<string, string> = {}) =>
  Object.entries(env).filter(([key]) => key.includes('ADMOB'));

describe('ad IDs per build profile', () => {
  it.each(profiles.filter(([name]) => name !== 'production'))(
    '%s uses only Google test IDs',
    (_name, profile) => {
      // Inheriting would pull in the production IDs unseen by this test.
      expect(profile.extends).toBeUndefined();
      // The app ID has no fallback, so it must be set; ad units fall back to TestIds.
      expect(profile.env?.ADMOB_APP_ID_ANDROID).toContain(TEST_PUBLISHER);
      const real = adIds(profile.env).filter(([, id]) => !id.startsWith(TEST_PUBLISHER));
      expect(real).toEqual([]);
    },
  );

  it('production uses real IDs for the app and every ad format', () => {
    const ids = adIds(eas.build.production.env);
    expect(ids.map(([key]) => key).sort()).toEqual([
      'ADMOB_APP_ID_ANDROID',
      'EXPO_PUBLIC_ADMOB_BANNER_ANDROID',
      'EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID',
      'EXPO_PUBLIC_ADMOB_REWARDED_ANDROID',
    ]);
    expect(ids.filter(([, id]) => id.startsWith(TEST_PUBLISHER))).toEqual([]);
  });
});
