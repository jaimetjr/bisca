import { AIDifficulty } from './types';
import { CardBackId, DEFAULT_CARD_BACK } from './brisca/card-backs';

export interface AppSettings {
  aiDifficulty: AIDifficulty;
  gameSpeed: 'slow' | 'normal' | 'fast';
  /**
   * Only present once the player picks one. LanguageProvider applies any saved
   * language on launch, so a default here would override the phone's language.
   */
  language?: string;
  cardBack: CardBackId;
}

export const DEFAULT_SETTINGS: AppSettings = {
  aiDifficulty: 'medium',
  gameSpeed: 'normal',
  cardBack: DEFAULT_CARD_BACK,
};
