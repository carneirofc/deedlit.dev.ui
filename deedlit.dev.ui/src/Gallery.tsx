"use client";

import type { MouseEvent, ReactNode } from "react";

import { useGalleryWindow } from "./lib/use-gallery-window";
import { useModifierHeld } from "./lib/use-modifier-held";
import { cn, INTERACTION_PATTERNS } from "./utils";

export type GalleryViewMode = "grid" | "masonry" | "list";

/** Tuning for the always-on sliding window (see {@link GalleryProps.windowing}).
 *  `pageSize` is the fetch-page row count and `pages` how many pages stay mounted
 *  (default 5 — the current page plus two each side); both are optional and only
 *  refine the window so it tracks the caller's real fetch pages. */
export interface GalleryWindowing {
  pageSize?: number;
  pages?: number;
}

/** Per-item context handed to every render slot. */
export interface GalleryItemContext {
  index: number;
  viewMode: GalleryViewMode;
  selected: boolean;
  selectMode: boolean;
  /** Open this item — in select mode this toggles selection instead. */
  open: () => void;
  /** Toggle this item's selection regardless of mode (for Ctrl/Cmd+click). */
  toggleSelect: () => void;
}

export interface GalleryProps<T> {
  items: T[];
  /** Stable React key (and identity) per item. */
  getKey: (item: T) => string;
  viewMode?: GalleryViewMode;
  /** Container class for the grid view (apps own their column scheme / density). */
  gridClassName?: string;
  /** Container class for the masonry view (e.g. CSS columns). */
  masonryClassName?: string;
  /** Container class for the list view. */
  listClassName?: string;
  /** Primary (unmodified) click on an item's media. */
  onOpen?: (index: number, item: T) => void;
  /** When set, the media is an anchor so modified/middle clicks open in a new tab. */
  getHref?: (item: T) => string | undefined;
  /** Multi-select (optional). */
  selectMode?: boolean;
  isSelected?: (item: T) => boolean;
  onToggleSelect?: (item: T) => void;
  /**
   * When set, a Ctrl/Cmd+click on an item toggles its selection (instead of
   * opening it / following the link) even when not already in select mode — the
   * app is expected to enter select mode off the resulting onToggleSelect.
   */
  selectOnCtrlClick?: boolean;
  /** The thumbnail / image. */
  renderMedia: (item: T, ctx: GalleryItemContext) => ReactNode;
  /** Caption / meta rendered after the media (grid/masonry) or beside it (list). */
  renderMeta?: (item: T, ctx: GalleryItemContext) => ReactNode;
  /** Hover actions — top-right in grid/masonry, row-end in list. */
  renderOverlay?: (item: T, ctx: GalleryItemContext) => ReactNode;
  /** Theming for the item wrapper; apps pass their own chrome (border/bg/padding). */
  cardClassName?: string;
  /** Extra classes when an item is selected. */
  selectedClassName?: string;
  /** Classes for the clickable media wrapper (e.g. cursor affordance). */
  mediaClassName?: string;
  className?: string;
  /** Optional tuning for the always-on sliding window. The window is built in
   *  (bounded DOM for large result sets) — this only refines its size so it
   *  tracks the caller's real fetch pages; omit it to use the defaults. */
  windowing?: GalleryWindowing;
}

const DEFAULT_SELECTED = "border-accent-cyan ring-2 ring-accent-cyan";

/** Checkbox overlay shown on each card/row while in select mode. */
function SelectCheck({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "ui-interactive flex h-5 w-5 items-center justify-center rounded border",
        checked
          ? "border-accent-cyan bg-accent-cyan text-ui-bg-deep"
          : "border-ui-border/80 bg-ui-bg/80 text-transparent backdrop-blur-sm"
      )}
      aria-hidden="true"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12l5 5 9-11" />
      </svg>
    </span>
  );
}

/** Holds the scroll height of the items outside the window. Spans every column so
 *  it offsets the grid as one block rather than occupying a single cell. */
function Spacer({ height, list }: { height: number; list: boolean }) {
  if (height <= 0) return null;
  return (
    <div
      aria-hidden="true"
      data-gallery-spacer=""
      style={list ? { height } : { height, gridColumn: "1 / -1" }}
    />
  );
}

/** The {@link GalleryProps} an item needs, passed through unchanged. */
type GalleryItemProps<T> = Pick<
  GalleryProps<T>,
  | "onOpen"
  | "getHref"
  | "isSelected"
  | "onToggleSelect"
  | "renderMedia"
  | "renderMeta"
  | "renderOverlay"
  | "cardClassName"
  | "selectedClassName"
  | "mediaClassName"
> & {
  item: T;
  itemKey: string;
  index: number;
  viewMode: GalleryViewMode;
  selectMode: boolean;
  selectOnCtrlClick: boolean;
  /** Ctrl/Cmd is held, so the next click selects instead of opening. */
  armed: boolean;
};

function GalleryItem<T>({
  item,
  itemKey,
  index,
  viewMode,
  selectMode,
  selectOnCtrlClick,
  armed,
  onOpen,
  getHref,
  isSelected,
  onToggleSelect,
  renderMedia,
  renderMeta,
  renderOverlay,
  cardClassName,
  selectedClassName,
  mediaClassName
}: GalleryItemProps<T>) {
  const list = viewMode === "list";
  const selected = isSelected?.(item) ?? false;
  const href = getHref?.(item);
  const toggleSelect = () => onToggleSelect?.(item);
  const ctx: GalleryItemContext = {
    index,
    viewMode,
    selected,
    selectMode,
    open: () => (selectMode ? toggleSelect() : onOpen?.(index, item)),
    toggleSelect
  };

  const onMediaClick = (e: MouseEvent) => {
    // Ctrl/Cmd+click selects the item (the app enters select mode off this)
    // rather than opening it or following the link in a new tab.
    const ctrlSelect = selectOnCtrlClick && !!onToggleSelect && (e.ctrlKey || e.metaKey);
    if (selectMode || ctrlSelect) {
      e.preventDefault();
      toggleSelect();
      return;
    }
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
    if (href && modified) return; // let the browser open the link
    e.preventDefault();
    onOpen?.(index, item);
  };

  const mediaProps = {
    onClick: onMediaClick,
    title: armed ? "Ctrl/Cmd-click to select" : undefined,
    "data-testid": `gallery-item-media-${itemKey}`,
    // The cursor class is last so twMerge wins over the app's cursor-zoom-in; it
    // is the --ui-cursor-interactive token so `data-ui-cursor="system"` is
    // honoured.
    className: cn(
      "block",
      !href && "text-left",
      INTERACTION_PATTERNS.focusRing,
      list && "shrink-0",
      mediaClassName,
      armed && INTERACTION_PATTERNS.cursor
    )
  };
  const media = href ? (
    <a href={href} {...mediaProps}>
      {renderMedia(item, ctx)}
    </a>
  ) : (
    <button type="button" {...mediaProps}>
      {renderMedia(item, ctx)}
    </button>
  );

  const checkPosition = list ? "shrink-0" : "absolute left-1.5 top-1.5";
  let check: ReactNode = null;
  if (selectMode) {
    check = (
      <button
        type="button"
        onClick={toggleSelect}
        aria-pressed={selected}
        aria-label={selected ? "Deselect" : "Select"}
        data-testid={`gallery-item-select-${itemKey}`}
        className={cn(
          "ui-press rounded",
          INTERACTION_PATTERNS.focusRing,
          checkPosition,
          !list && "z-10"
        )}
      >
        <SelectCheck checked={selected} />
      </button>
    );
  } else if (armed) {
    // Unchecked select-check as a "this will select" cue.
    check = (
      <span
        className={cn(
          "pointer-events-none z-10 opacity-70 transition-opacity group-hover:opacity-100",
          checkPosition
        )}
        aria-hidden="true"
      >
        <SelectCheck checked={false} />
      </span>
    );
  }

  const overlay = !selectMode && renderOverlay && (
    <div
      className={
        list
          ? "shrink-0"
          : "pointer-events-none absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100"
      }
    >
      {renderOverlay(item, ctx)}
    </div>
  );

  return (
    <div
      data-gallery-item=""
      data-testid={`gallery-item-${itemKey}`}
      data-index={index}
      className={cn(
        "group",
        list ? "flex items-center gap-3" : "relative",
        viewMode === "masonry" && "mb-3 break-inside-avoid",
        cardClassName,
        selected && selectedClassName,
        armed && "ring-1 ring-accent-cyan/30 hover:ring-2 hover:ring-accent-cyan/70"
      )}
    >
      {list ? (
        <>
          {check}
          {media}
          {renderMeta && <div className="min-w-0 flex-1">{renderMeta(item, ctx)}</div>}
          {overlay}
        </>
      ) : (
        <>
          {media}
          {check}
          {overlay}
          {renderMeta?.(item, ctx)}
        </>
      )}
    </div>
  );
}

/**
 * Generic, presentation-only media grid. Owns layout (grid / masonry / list),
 * the selection checkbox + ring, and click semantics (open vs. toggle-select,
 * with modified clicks falling through to a real link when `getHref` is given).
 * Everything domain-specific — what the thumbnail, caption and hover actions
 * look like — is supplied by the caller through render slots, so the component
 * carries no app data shape and no framework image dependency.
 */
export function Gallery<T>({
  items,
  getKey,
  viewMode = "grid",
  gridClassName = "grid gap-3",
  masonryClassName = "gap-3",
  listClassName = "flex flex-col gap-2",
  selectMode = false,
  selectOnCtrlClick = false,
  selectedClassName = DEFAULT_SELECTED,
  className,
  windowing,
  ...itemProps
}: GalleryProps<T>) {
  const list = viewMode === "list";

  const { containerRef, range, top, bottom } = useGalleryWindow({
    itemCount: items.length,
    firstKey: items.length ? getKey(items[0]) : "",
    layoutKey: viewMode,
    // Masonry flows column-major (CSS multi-column), so a contiguous index slice
    // does NOT map to a vertical band of the viewport the way it does for a
    // row-major grid/list — windowing it strands blank columns as you scroll. The
    // window keys off row-major geometry, so it only engages for grid/list; masonry
    // renders every item (its variable heights already keep the DOM modest).
    windowed: viewMode !== "masonry",
    pages: windowing?.pages,
    pageSize: windowing?.pageSize
  });

  // While `selectOnCtrlClick` is on and we're not already in select mode, a held
  // Ctrl/Cmd "arms" selection: the next click toggles select instead of opening.
  // The items advertise it — pointer cursor + a select check hint + a hover ring —
  // so the user sees a card is clickable-to-select before committing the click.
  const armed = useModifierHeld(selectOnCtrlClick && !selectMode);

  const containerClass = { grid: gridClassName, masonry: masonryClassName, list: listClassName };

  return (
    <div ref={containerRef} className={cn(containerClass[viewMode], className)}>
      <Spacer height={top} list={list} />
      {items.slice(range.start, range.end).map((item, i) => {
        const itemKey = getKey(item);
        return (
          <GalleryItem
            key={itemKey}
            {...itemProps}
            item={item}
            itemKey={itemKey}
            index={range.start + i}
            viewMode={viewMode}
            selectMode={selectMode}
            selectOnCtrlClick={selectOnCtrlClick}
            selectedClassName={selectedClassName}
            armed={armed}
          />
        );
      })}
      <Spacer height={bottom} list={list} />
    </div>
  );
}

export default Gallery;
