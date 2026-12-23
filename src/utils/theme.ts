export type Theme = 'light' | 'dark' | 'pink' | 'pink-light' | 'green-light' | 'green-dark';

/**
 * Thèmes appariés clair ↔ sombre. Le bouton de bascule garde ainsi la teinte
 * choisie : auparavant il renvoyait systématiquement sur `dark` ou `light`,
 * ce qui effaçait la préférence « Rose » ou « Vert » de l'utilisateur.
 */
export const THEME_PAIRS: Record<Theme, Theme> = {
  light: 'dark',
  dark: 'light',
  'pink-light': 'pink',
  pink: 'pink-light',
  'green-light': 'green-dark',
  'green-dark': 'green-light',
};

export const isDarkTheme = (theme: Theme) =>
  theme === 'dark' || theme === 'pink' || theme === 'green-dark';
