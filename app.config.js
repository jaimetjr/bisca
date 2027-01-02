const baseConfig = require('./app.json');

// The ad plugin is listed here only, never in app.json: with two entries the one
// from app.json wins, and its ID ends up in the store build.
// Without an app ID the ad library crashes on start, so fall back to Google's test IDs.
const plugins = [
  ...baseConfig.expo.plugins,
  [
    'react-native-google-mobile-ads',
    {
      androidAppId:
        process.env.ADMOB_APP_ID_ANDROID || 'ca-app-pub-3940256099942544~3347511713',
      iosAppId: process.env.ADMOB_APP_ID_IOS || 'ca-app-pub-3940256099942544~1458002511',
    },
  ],
];

module.exports = {
  ...baseConfig,
  expo: {
    ...baseConfig.expo,
    plugins,
    android: {
      ...baseConfig.expo.android,
      // Cleartext HTTP is only needed in development, where the app talks to
      // http://10.0.2.2:5000. EAS sets EAS_BUILD_PROFILE per build profile;
      // local runs (unset) count as development. Preview/production talk HTTPS.
      usesCleartextTraffic:
        (process.env.EAS_BUILD_PROFILE ?? 'development') === 'development',
    },
    extra: {
      ...baseConfig.expo.extra,
    },
  },
};
