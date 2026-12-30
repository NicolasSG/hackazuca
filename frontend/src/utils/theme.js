// The color theme: the data-theme attribute on <html>, which index.html sets before the page is
// drawn, and the choice made with the header button, in localStorage. Nothing is saved until
// that first click, so until then the site keeps following the system's theme.
import { DARK_THEME_QUERY, THEMES, THEME_STORAGE_KEY } from "./config";

export const getPageTheme = () => (
  document.documentElement.dataset.theme === THEMES.dark ? THEMES.dark : THEMES.light
);

export const setPageTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
};

export const getSavedTheme = () => localStorage.getItem(THEME_STORAGE_KEY);

export const saveTheme = (theme) => localStorage.setItem(THEME_STORAGE_KEY, theme);

// The system's theme, and a way to follow its changes (a phone that turns dark at night).
export const darkThemeMedia = window.matchMedia(DARK_THEME_QUERY);

export const getSystemTheme = () => (darkThemeMedia.matches ? THEMES.dark : THEMES.light);
