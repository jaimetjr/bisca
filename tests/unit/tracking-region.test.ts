import { describe, it, expect } from 'vitest';
import { isTrackingAllowed } from '../../shared/lib/tracking/region';

describe('isTrackingAllowed', () => {
  it('allows a phone set up in Brazil', () => {
    expect(isTrackingAllowed('BR', 'America/Sao_Paulo')).toBe(true);
  });

  it.each(['PT', 'IT', 'DE', 'GB', 'IS', 'NO', 'LI'])('blocks the EEA/UK region %s', (region) => {
    expect(isTrackingAllowed(region, 'America/Sao_Paulo')).toBe(false);
  });

  it.each(['Europe/Lisbon', 'Atlantic/Azores', 'Atlantic/Canary', 'Atlantic/Reykjavik', 'Asia/Nicosia', 'GB', 'Portugal'])(
    'blocks a phone in %s even when its region says Brazil',
    (zone) => {
      expect(isTrackingAllowed('BR', zone)).toBe(false);
    },
  );

  it.each([
    [null, 'America/Sao_Paulo'],
    ['BR', null],
    ['BR', 'GMT'],
    ['BR', 'Etc/UTC'],
  ])('blocks when the place cannot be told (%s, %s)', (region, zone) => {
    expect(isTrackingAllowed(region, zone)).toBe(false);
  });
});
