import type { UserSettings } from '../types';

/**
 * Single source of truth for NOVA's default user settings. Kept in its own
 * module so the Settings Center logic and tests can import it without pulling
 * in the React context.
 *
 * NOVA is pure light: the resolved theme is always `light` and the default
 * accent is indigo (#5B5FEF).
 */
export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  accentColor: '#5B5FEF',
  fontSize: 'md',
  animations: true,
  compactMode: false,
  defaultSuite: 'all',
  autoDownload: false,
  keepHistory: true,
  confirmBeforeClearing: true,
  reducedMotion: false,
  highContrast: false,
  soundEffects: false,
  ambientLighting: false,
  performanceMode: 'auto',
  bottomNav: true,
  dockBadges: true,
  keepSearchHistory: true,
};
