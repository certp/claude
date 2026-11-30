import { useSyncExternalStore } from 'react';

import { LS } from './storage';
import { DARK_THEMES, THEME_KEY, isTheme, resolveTheme, type Theme } from './theme';
import { subscribeStorage } from './useStorageSnapshot';

function readTheme(): Theme {
  const saved = LS.get(THEME_KEY);

  return isTheme(saved) ? saved : 'system';
}

function applyTheme() {
  const resolved = resolveTheme(
    readTheme(),
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const root = document.documentElement;
  const palette = DARK_THEMES.find((theme) => theme.id === resolved);
  root.dataset.theme = resolved;
  root.dataset.colorScheme = palette ? 'dark' : 'light';
  const colors = {
    '--bg': palette?.bg,
    '--surface': palette?.surface,
    '--surface-2': palette?.elevated,
    '--line': palette?.border,
    '--ink': palette?.text,
    '--primary': palette?.accent,
    '--primary-ink': palette?.ink,
    '--gray': palette?.elevated,
  };
  for (const [key, value] of Object.entries(colors)) {
    if (value) root.style.setProperty(key, value);
    else root.style.removeProperty(key);
  }
}

export function initializeTheme() {
  applyTheme();
  subscribeStorage(applyTheme);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
}

export function useThemePreference() {
  return useSyncExternalStore(subscribeStorage, readTheme, () => 'system' as Theme);
}

export function setTheme(theme: Theme) {
  return LS.set(THEME_KEY, theme);
}
