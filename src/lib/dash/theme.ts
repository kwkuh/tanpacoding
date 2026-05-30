// Single source of truth for theme. Key matches the boot script in
// layout.tsx ("tanpacoding-theme") so the choice survives reloads with no
// flash. Applying just toggles the `.dark` class — every token + the
// global color transition handle the smooth light/dark switch.

export type Theme = "system" | "light" | "dark";

const KEY = "tanpacoding-theme";

export function prefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  );
}

export function getTheme(): Theme {
  if (typeof window === "undefined") return "system";
  return (localStorage.getItem(KEY) as Theme) || "system";
}

export function resolvedIsDark(t: Theme = getTheme()): boolean {
  return t === "dark" || (t === "system" && prefersDark());
}

export function applyTheme(t: Theme): void {
  if (typeof document === "undefined") return;
  const isDark = resolvedIsDark(t);
  document.documentElement.classList.toggle("dark", isDark);
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* private mode */
  }
}

/** One-tap switch: flips between light and dark from whatever is showing. */
export function toggleTheme(): Theme {
  const next: Theme = resolvedIsDark() ? "light" : "dark";
  applyTheme(next);
  return next;
}

/** Keep "system" in sync with OS changes while the app is open. */
export function watchSystemTheme(): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const on = () => {
    if (getTheme() === "system") applyTheme("system");
  };
  mq.addEventListener?.("change", on);
  return () => mq.removeEventListener?.("change", on);
}
