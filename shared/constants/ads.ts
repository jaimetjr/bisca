// How often a full-screen ad (interstitial) may show. Practice never counts.

/** Completed matches before the first ad: it can show once match 6 has ended. */
export const FIRST_INTERSTITIAL_AFTER_MATCH = 6;
/** Completed matches between one ad and the next. */
export const MATCHES_BETWEEN_INTERSTITIALS = 3;
/** Minimum time between ads. Applies on top of the match gap. */
export const MIN_MS_BETWEEN_INTERSTITIALS = 5 * 60 * 1000;
