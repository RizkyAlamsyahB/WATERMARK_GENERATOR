export const THEME_STORAGE_KEY = "docmark-theme";
export const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";

// Apply the saved or system theme before the interface is painted.
export const THEME_BOOTSTRAP = `(() => {
  let saved;
  try { saved = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch {}
  const manual = saved === "dark" || saved === "light";
  const root = document.documentElement;
  root.dataset.theme = manual ? saved : (matchMedia(${JSON.stringify(SYSTEM_THEME_QUERY)}).matches ? "dark" : "light");
  if (manual) root.dataset.themeManual = "";
})();`;
