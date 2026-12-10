/** Light or dark appearance, remembered on this device. */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "slm-theme";
const CHANGED = "slm-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Runs in <head> before the page is drawn, so a dark page never flashes light first. */
export const themeScript = `try{var c=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=c==="dark"||(c==="system"&&matchMedia("${DARK_QUERY}").matches)?"dark":"light"}catch(e){}`;

export function storedTheme(): ThemeChoice {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === "dark" || c === "system" ? c : "light";
  } catch {
    return "light";
  }
}

export function isDark(): boolean {
  return document.documentElement.dataset.theme === "dark";
}

function paint(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private windows can refuse storage; the choice still applies to this visit.
  }
  paint(choice);
  window.dispatchEvent(new Event(CHANGED));
}

/** For useSyncExternalStore: also follows the device when the choice is "system". */
export function subscribeTheme(notify: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const device = () => {
    if (storedTheme() === "system") paint("system");
    notify();
  };
  media.addEventListener("change", device);
  window.addEventListener(CHANGED, notify);
  return () => {
    media.removeEventListener("change", device);
    window.removeEventListener(CHANGED, notify);
  };
}
