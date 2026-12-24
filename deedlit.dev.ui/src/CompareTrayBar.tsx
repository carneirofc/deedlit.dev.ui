"use client";

import type { ReactNode } from "react";

import { cn, INTERACTION_PATTERNS } from "./utils";

export type CompareTrayItem = {
  id: string;
  thumbnailUrl: string;
  alt?: string;
};

export type CompareTrayBarProps = {
  items: CompareTrayItem[];
  /** Total comparison slots; empty slots render as dashed placeholders. */
  max: number;
  onRemove: (id: string) => void;
  onClear: () => void;
  /** Leading caption (hidden on narrow screens). */
  label?: string;
  /** Minimum items before the compare action is enabled. */
  minToCompare?: number;
  clearLabel?: string;
  removeLabel?: string;
  className?: string;
  /**
   * Renders the primary compare action. Receives the recommended `className`,
   * `disabled` state, and current `count` so the app can supply a router `Link`
   * (or a plain anchor / button) without the lib depending on a router.
   */
  renderCompareAction: (opts: { className: string; disabled: boolean; count: number }) => ReactNode;
};

const COMPARE_ACTION_BASE = cn(
  "rounded-lg px-3 py-2 text-ui-xs font-medium",
  INTERACTION_PATTERNS.lift,
  INTERACTION_PATTERNS.focusRingFlush
);
const COMPARE_ACTION_ENABLED = "bg-accent-cyan text-ui-bg-deep hover:opacity-90";
const COMPARE_ACTION_DISABLED =
  "pointer-events-none border border-ui-border/50 text-ui-ink-muted opacity-50";

/**
 * Floating selection tray: shows queued items as thumbnails with quick-remove,
 * a clear button, and a primary compare action. Presentational — the app owns
 * the tray store and the navigation target (via `renderCompareAction`).
 */
export function CompareTrayBar({
  items,
  max,
  onRemove,
  onClear,
  label = "Compare",
  minToCompare = 2,
  clearLabel = "Clear",
  removeLabel = "Remove from comparison",
  className,
  renderCompareAction
}: CompareTrayBarProps) {
  if (items.length === 0) return null;

  const disabled = items.length < minToCompare;
  const actionClassName = cn(
    COMPARE_ACTION_BASE,
    disabled ? COMPARE_ACTION_DISABLED : COMPARE_ACTION_ENABLED
  );

  return (
    <div
      data-testid="compare-tray"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-20 z-70 flex justify-center px-3 md:bottom-4",
        className
      )}
    >
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-ui-border/70 bg-ui-bg/95 p-2.5 shadow-panel-lg backdrop-blur-xl">
        {label ? (
          <span className="hidden px-1 text-ui-xs text-ui-ink-muted sm:block">{label}</span>
        ) : null}
        <div className="flex items-center gap-1.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="group relative"
              data-testid={`compare-tray-item-${item.id}`}
            >
              <img
                src={item.thumbnailUrl}
                width={44}
                height={44}
                alt={item.alt ?? ""}
                className="h-11 w-11 rounded-lg border border-ui-border/60 object-cover"
              />
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className={cn(
                  "absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border border-ui-border/70 bg-ui-bg text-ui-2xs text-ui-ink-muted hover:border-rose-400 hover:text-rose-500",
                  INTERACTION_PATTERNS.press,
                  INTERACTION_PATTERNS.focusRingFlush
                )}
                aria-label={removeLabel}
                data-testid={`compare-tray-remove-${item.id}`}
              >
                ×
              </button>
            </div>
          ))}
          {Array.from({ length: Math.max(0, max - items.length) }).map((_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: empty placeholder slots have no identity beyond their position.
              key={`slot-${i}`}
              className="h-11 w-11 rounded-lg border border-dashed border-ui-border/50"
              aria-hidden="true"
            />
          ))}
        </div>
        <button
          type="button"
          onClick={onClear}
          className={cn(
            "rounded-lg border border-ui-border/70 px-2.5 py-2 text-ui-xs text-ui-ink-muted hover:border-ui-border hover:text-ui-ink",
            INTERACTION_PATTERNS.press,
            INTERACTION_PATTERNS.focusRingFlush
          )}
          data-testid="compare-tray-clear"
        >
          {clearLabel}
        </button>
        {renderCompareAction({ className: actionClassName, disabled, count: items.length })}
      </div>
    </div>
  );
}
