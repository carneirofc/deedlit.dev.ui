/**
 * Theme model behind `ThemeToggleButton`: reading, applying and persisting the
 * light/dark choice, plus the floating button's saved position. No React here,
 * so it is unit tested on its own (`theme.test.ts`).
 */

export type ThemeMode = "light" | "dark";

/** A constant text, or one per current theme saying what a click does from it. */
export type ThemeText = string | Readonly<Record<ThemeMode, string>>;

export type DragPosition = { x: number; y: number };

/** `localStorage` key holding an explicit user choice. */
export const THEME_STORAGE_KEY = "ui-theme";
/** `localStorage` key holding the floating button's position. */
export const POSITION_STORAGE_KEY = "theme-toggle-position";

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

export function readStoredTheme(): ThemeMode | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(stored) ? stored : null;
  } catch {
    // Storage can be disabled (privacy mode, sandboxed iframes).
    return null;
  }
}

export function writeStoredTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Best effort: the theme still applies for this page view.
  }
}

/**
 * The theme to start with: the stored choice, else a `data-theme="dark"`
 * already on `<html>`, else the OS preference. Never writes anything.
 */
export function resolveInitialTheme(read: () => ThemeMode | null = readStoredTheme): ThemeMode {
  if (typeof window === "undefined") return "light";

  try {
    const stored = read();
    if (isThemeMode(stored)) return stored;

    if (document.documentElement.getAttribute("data-theme") === "dark") return "dark";

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** The text for the current theme; `null` means the theme is not known yet. */
export function resolveThemeText(text: ThemeText, theme: ThemeMode | null): string | undefined {
  if (typeof text === "string") return text;
  return theme ? text[theme] : undefined;
}

/** Mirror the theme onto `<html data-theme>`. Does not persist it. */
export function applyTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute("data-theme", theme);
}

/**
 * Handle an explicit toggle: flip the theme and persist the result. This is the
 * only place a theme is written, so visitors who never choose one keep
 * following their OS preference.
 */
export function chooseOppositeTheme(
  current: ThemeMode,
  write: (theme: ThemeMode) => void = writeStoredTheme
): ThemeMode {
  const next = current === "dark" ? "light" : "dark";
  try {
    write(next);
  } catch {
    // A failing custom writer must not block the visible change.
  }
  return next;
}

/** Parse a saved position. Anything but two finite numbers is `null`. */
export function parseDragPosition(raw: string | null): DragPosition | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { x, y } = parsed as Record<string, unknown>;
    return typeof x === "number" &&
      typeof y === "number" &&
      Number.isFinite(x) &&
      Number.isFinite(y)
      ? { x, y }
      : null;
  } catch {
    return null;
  }
}

export function loadDragPosition(): DragPosition | null {
  try {
    return parseDragPosition(window.localStorage.getItem(POSITION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveDragPosition(position: DragPosition): void {
  try {
    window.localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(position));
  } catch {
    // Best effort.
  }
}
