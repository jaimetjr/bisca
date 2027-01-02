import { describe, it, expect } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared/lib/settings';

/** What useSettings writes when the player changes `patch` on a fresh install. */
const saved = (patch: object) => JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, ...patch }));

describe('saved settings', () => {
  it('changing the difficulty does not save a language the player never picked', () => {
    // LanguageProvider applies any saved language on the next launch, so a
    // default one here turns a Portuguese phone's app English.
    expect(saved({ aiDifficulty: 'hard' })).not.toHaveProperty('language');
  });

  it('keeps the language the player did pick', () => {
    expect(saved({ language: 'pt' }).language).toBe('pt');
  });
});
