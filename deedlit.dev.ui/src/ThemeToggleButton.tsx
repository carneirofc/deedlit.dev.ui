"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from "react";

import {
  applyTheme,
  chooseOppositeTheme,
  type DragPosition,
  loadDragPosition,
  readStoredTheme,
  resolveInitialTheme,
  resolveThemeText,
  saveDragPosition,
  type ThemeMode,
  type ThemeText,
  writeStoredTheme
} from "./lib/theme";

// ── Public types ─────────────────────────────────────────────────────
export type { ThemeMode } from "./lib/theme";

export type ThemeTogglePlacement = "floating" | "inline";

export interface ThemeToggleButtonProps {
  /** Read the persisted theme. Defaults to `localStorage.getItem("ui-theme")`. */
  readTheme?: () => ThemeMode | null;
  /**
   * Persist the theme the user picked. Called only on an explicit toggle, never
   * on mount. Defaults to `localStorage.setItem("ui-theme", theme)`.
   */
  writeTheme?: (theme: ThemeMode) => void;
  /** Extra class names appended to the button element. */
  className?: string;
  /**
   * `"floating"` is a fixed, draggable button that remembers its position.
   * `"inline"` renders in normal flow (e.g. inside a header): not fixed, not
   * draggable, no saved position.
   * @default "floating"
   */
  placement?: ThemeTogglePlacement;
  /**
   * Accessible name. A string names the button once and for all, and
   * `aria-pressed` (pressed = dark) carries the state. A text per theme names
   * the action instead, so `aria-pressed` is left out: a changing name and a
   * changing state would contradict each other.
   *
   * The server cannot know the theme, so a text per theme is absent until
   * hydration. Until then `children` name the button.
   * @default "Toggle theme"
   */
  label?: ThemeText;
  /**
   * Tooltip, constant or per theme (absent until hydration, like `label`).
   * Defaults to a short hint matching the placement.
   */
  title?: ThemeText;
  /** Replaces the default moon icon. */
  children?: ReactNode;
}

// ── Internal helpers ─────────────────────────────────────────────────
const DRAG_THRESHOLD = 5;
const ICON_CLASS = "h-4 w-4 shrink-0 fill-none stroke-current";

const DEFAULT_TITLES: Record<ThemeTogglePlacement, string> = {
  floating: "Toggle light/dark theme — drag to reposition",
  inline: "Toggle light/dark theme"
};

function clampPosition(x: number, y: number): DragPosition {
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const buttonSize = 40;
  return {
    x: Math.max(4, Math.min(x, viewportW - buttonSize - 4)),
    y: Math.max(4, Math.min(y, viewportH - buttonSize - 4))
  };
}

const subscribeNever = () => () => {};
const onClient = () => true;
const onServer = () => false;

/** `false` on the server and while hydrating, `true` from then on. */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribeNever, onClient, onServer);
}

/** Drag-to-reposition for the floating placement; inert when disabled. */
function useDragPosition(enabled: boolean) {
  const [position, setPosition] = useState<DragPosition | null>(null);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const startRef = useRef({ mouseX: 0, mouseY: 0, elX: 0, elY: 0 });

  // Load the saved position on mount and keep it on screen after a resize.
  useEffect(() => {
    if (!enabled) return;
    const saved = loadDragPosition();
    if (saved) setPosition(clampPosition(saved.x, saved.y));

    function handleResize() {
      setPosition((prev) => (prev ? clampPosition(prev.x, prev.y) : null));
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [enabled]);

  const onPointerDown = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    startRef.current = { mouseX: e.clientX, mouseY: e.clientY, elX: rect.left, elY: rect.top };
    isDraggingRef.current = false;
    didDragRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - startRef.current.mouseX;
    const dy = e.clientY - startRef.current.mouseY;
    if (!isDraggingRef.current && Math.sqrt(dx * dx + dy * dy) < DRAG_THRESHOLD) return;
    isDraggingRef.current = true;
    didDragRef.current = true;
    setPosition(clampPosition(startRef.current.elX + dx, startRef.current.elY + dy));
  }, []);

  const onPointerUp = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setPosition((prev) => {
        if (prev) saveDragPosition(prev);
        return prev;
      });
    }
  }, []);

  /** Whether the click now firing ended a drag. Resets the flag. */
  const consumeDrag = useCallback(() => {
    const dragged = didDragRef.current;
    didDragRef.current = false;
    return dragged;
  }, []);

  if (!enabled) return { isPositioned: false, consumeDrag, buttonProps: {} };

  const style: CSSProperties = position
    ? {
        left: position.x,
        top: position.y,
        right: "auto",
        transition: isDraggingRef.current ? "none" : undefined
      }
    : {};

  return {
    isPositioned: position !== null,
    consumeDrag,
    buttonProps: { onPointerDown, onPointerMove, onPointerUp, style }
  };
}

// ── Component ────────────────────────────────────────────────────────
/**
 * Light/dark toggle. Applies the theme as `<html data-theme>` on mount and
 * persists it only when the user toggles, so visitors without a stored choice
 * keep following `prefers-color-scheme`.
 */
export default function ThemeToggleButton({
  readTheme = readStoredTheme,
  writeTheme = writeStoredTheme,
  className,
  placement = "floating",
  label = "Toggle theme",
  title = DEFAULT_TITLES[placement],
  children
}: ThemeToggleButtonProps) {
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme(readTheme));
  const floating = placement === "floating";
  const { isPositioned, consumeDrag, buttonProps } = useDragPosition(floating);
  // The server renders "light". Hydration does not patch mismatched attributes,
  // so match it first and expose the real state in the following render.
  const hydrated = useHydrated();
  const knownTheme = hydrated ? theme : null;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleClick = () => {
    if (consumeDrag()) return;
    setTheme(chooseOppositeTheme(theme, writeTheme));
  };

  const placementClass = floating
    ? ["theme-toggle-btn", isPositioned ? "" : "right-4 top-4 md:right-6 md:top-5"]
    : ["theme-toggle-inline"];

  return (
    <button
      type="button"
      data-testid="theme-toggle-button"
      onClick={handleClick}
      {...buttonProps}
      aria-label={resolveThemeText(label, knownTheme)}
      aria-pressed={typeof label === "string" ? knownTheme === "dark" : undefined}
      className={[...placementClass, className ?? ""].filter(Boolean).join(" ")}
      title={resolveThemeText(title, knownTheme)}
      suppressHydrationWarning={true}
    >
      {children ?? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={ICON_CLASS} strokeWidth="1.9">
          <path d="M21 12.8A8.9 8.9 0 1 1 11.2 3a7.3 7.3 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}
