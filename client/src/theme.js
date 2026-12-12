// Theme choice: 'system' (follows the OS light/dark setting), 'light', 'dark' or 'navy'. Stored per device.
const KEY = 'radiowiki-theme';
const media = window.matchMedia?.('(prefers-color-scheme: dark)');

export const THEMES = [
  ['system', 'Sistem varsayılanı'],
  ['light', 'Gündüz'],
  ['dark', 'Gece'],
  ['navy', 'Lacivert'],
];

export function getTheme() {
  return localStorage.getItem(KEY) || 'system';
}

function apply(choice) {
  const theme = choice === 'system' ? (media?.matches ? 'dark' : 'light') : choice;
  document.documentElement.dataset.theme = theme;
}

export function setTheme(choice) {
  localStorage.setItem(KEY, choice);
  apply(choice);
}

apply(getTheme());
media?.addEventListener?.('change', () => { if (getTheme() === 'system') apply('system'); });
