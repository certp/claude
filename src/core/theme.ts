export const THEME_KEY = 'ccprac.v1.theme';

export const DARK_THEMES = [
  {
    id: 'arctic-blue',
    name: 'Arctic Blue',
    bg: '#111d2e',
    surface: '#1c2e45',
    elevated: '#263d57',
    border: '#385774',
    accent: '#7dd3fc',
    text: '#edf7ff',
    ink: '#102439',
  },
  {
    id: 'emerald-studio',
    name: 'Emerald Studio',
    bg: '#102521',
    surface: '#193831',
    elevated: '#24483f',
    border: '#39665a',
    accent: '#5eeab5',
    text: '#ecfff6',
    ink: '#10372a',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    bg: '#1b1b20',
    surface: '#292930',
    elevated: '#34343c',
    border: '#4d4950',
    accent: '#f5cb77',
    text: '#fff7e8',
    ink: '#30230c',
  },
  {
    id: 'peach-plum',
    name: 'Peach & Plum',
    bg: '#291c30',
    surface: '#3a2942',
    elevated: '#49354f',
    border: '#684b6d',
    accent: '#ffaa96',
    text: '#fff1f6',
    ink: '#482128',
  },
  {
    id: 'matcha-dark',
    name: 'Matcha Dark',
    bg: '#222820',
    surface: '#303a2b',
    elevated: '#3b4835',
    border: '#53664a',
    accent: '#c4e88b',
    text: '#f4f9eb',
    ink: '#26361c',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    bg: '#1a1e39',
    surface: '#282e50',
    elevated: '#343c62',
    border: '#4d5886',
    accent: '#a9b8ff',
    text: '#f3f4ff',
    ink: '#20264d',
  },
  {
    id: 'espresso',
    name: 'Espresso',
    bg: '#241c18',
    surface: '#382b24',
    elevated: '#46372e',
    border: '#695243',
    accent: '#f5bd91',
    text: '#fff1e5',
    ink: '#41281a',
  },
  {
    id: 'coral-graphite',
    name: 'Coral Graphite',
    bg: '#20242b',
    surface: '#2c323c',
    elevated: '#373f4b',
    border: '#505c6c',
    accent: '#ff8f87',
    text: '#f5f7fa',
    ink: '#43201d',
  },
] as const;

export type Theme = 'system' | 'light' | (typeof DARK_THEMES)[number]['id'];

export function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || DARK_THEMES.some((theme) => theme.id === value);
}

export function resolveTheme(theme: Theme, prefersDark: boolean) {
  return theme === 'system' ? (prefersDark ? 'arctic-blue' : 'light') : theme;
}
