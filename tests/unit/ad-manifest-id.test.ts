import path from 'path';
import { createRequire } from 'module';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { compileModsAsync, withPlugins } from '@expo/config-plugins';
import eas from '../../eas.json';

const ROOT = path.resolve(__dirname, '../..');
const PLUGIN = 'react-native-google-mobile-ads';
const TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const require = createRequire(import.meta.url);

/** Runs the real ad plugin and returns the app IDs that land in the Android manifest. */
async function manifestAppIds(appId: string, profile: string): Promise<string[]> {
  vi.stubEnv('ADMOB_APP_ID_ANDROID', appId);
  vi.stubEnv('EAS_BUILD_PROFILE', profile);
  delete require.cache[require.resolve('../../app.config.js')];
  const { expo } = require('../../app.config.js');

  const adPlugins = expo.plugins.filter(
    (p: string | [string, unknown]) => (Array.isArray(p) ? p[0] : p) === PLUGIN,
  );
  const config = withPlugins(
    {
      name: expo.name,
      slug: expo.slug,
      android: { package: expo.android.package },
      _internal: { projectRoot: ROOT },
    },
    adPlugins,
  );
  const result = await compileModsAsync(config, {
    projectRoot: ROOT,
    platforms: ['android'],
    introspect: true,
  });
  const metaData: { $: Record<string, string> }[] =
    result._internal?.modResults.android.manifest.manifest.application[0]['meta-data'] ?? [];
  return metaData
    .filter((m) => m.$['android:name'] === 'com.google.android.gms.ads.APPLICATION_ID')
    .map((m) => m.$['android:value']);
}

// eas.json having the right ID is not enough: 1.4.1 shipped with Google's test app ID
// because the plugin was listed twice. So check what reaches the manifest.
describe('AdMob app ID in the Android manifest', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(Object.entries(eas.build))('%s gets the ID set in eas.json', async (name, profile) => {
    const expected = profile.env.ADMOB_APP_ID_ANDROID;
    expect(await manifestAppIds(expected, name)).toEqual([expected]);
  });

  // The ad library crashes on start without an app ID.
  it('falls back to the test ID when none is set', async () => {
    expect(await manifestAppIds('', 'development')).toEqual([TEST_APP_ID]);
  });
});
