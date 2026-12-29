// Tracking runs only outside the EEA and the UK, where a stored install id
// would need consent first. The phone's region and its clock must both say so;
// anything unclear counts as "do not track".

const EEA_AND_UK = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES',
  'SE', 'IS', 'LI', 'NO', 'GB',
  // French regions that are part of the EU, and Åland and Gibraltar.
  'GF', 'GP', 'MQ', 'RE', 'YT', 'MF', 'AX', 'GI',
]);

// European time zones that are not named Europe/*.
const EUROPEAN_ZONES = new Set([
  'Atlantic/Azores', 'Atlantic/Madeira', 'Atlantic/Canary', 'Atlantic/Reykjavik',
  'Atlantic/Jan_Mayen', 'Arctic/Longyearbyen', 'Asia/Nicosia', 'Asia/Famagusta',
  'Africa/Ceuta', 'America/Cayenne', 'America/Guadeloupe', 'America/Martinique',
  'America/Marigot', 'Indian/Reunion', 'Indian/Mayotte',
]);

export function isTrackingAllowed(region: string | null, timeZone: string | null): boolean {
  if (!region || EEA_AND_UK.has(region.toUpperCase())) return false;
  // Old one-word names ("GB", "Portugal") and "GMT"/"Etc/UTC" do not say where
  // the phone is.
  if (!timeZone || !timeZone.includes('/') || timeZone.startsWith('Etc/')) return false;
  return !timeZone.startsWith('Europe/') && !EUROPEAN_ZONES.has(timeZone);
}
