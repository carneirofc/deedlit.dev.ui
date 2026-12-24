// Geometry of the Gallery's sliding window, kept free of React and the DOM so
// it can be unit-tested. `use-gallery-window.ts` feeds it measured cards.

/** Contiguous slice of item indices to mount: `start` inclusive, `end` exclusive. */
export interface GalleryRange {
  start: number;
  end: number;
}

/** Live grid geometry: column count and vertical stride of one row, in pixels. */
export interface GalleryGeometry {
  cols: number;
  rowH: number;
}

/** The part of a card's `DOMRect` the window needs. */
export type CardRect = Pick<DOMRect, "left" | "top" | "bottom">;

/** Derive columns and row stride from the mounted cards (at least one). */
export function measureGeometry(rects: readonly CardRect[]): GalleryGeometry {
  // Columns = the number of distinct left edges among the mounted cards (the
  // grid's column count; 1 for the list view). Rounded to swallow sub-pixel
  // drift. This reads geometry directly, so it self-corrects after a resize.
  const cols = Math.max(1, new Set(rects.map((r) => Math.round(r.left))).size);

  // Per-row vertical stride, averaged over every mounted row rather than read
  // from the first pair. That stays exact for a uniform grid and robust when
  // rows differ in height (wrapped captions / mixed media), where a single-pair
  // measure would drift. Clamped to >= 1 so a not-yet-laid-out grid (all cards
  // still zero-height) can never divide by zero and strand the window.
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const rowsMounted = Math.max(1, Math.ceil(rects.length / cols));
  const rowH = Math.max(1, (bottom - rects[0].top) / rowsMounted);
  return { cols, rowH };
}

/** The window of `windowCount` items around the viewport. */
export function windowAround(options: {
  itemCount: number;
  windowCount: number;
  /** Items to keep mounted above the first one on screen. */
  behindCount: number;
  /** Absolute index of the first mounted card. */
  firstIndex: number;
  /** Viewport-relative top of that card. */
  firstTop: number;
  geometry: GalleryGeometry;
}): GalleryRange {
  const { itemCount, windowCount, behindCount, firstIndex, firstTop, geometry } = options;
  const { cols, rowH } = geometry;
  // The first mounted card sits at viewport-Y `firstTop`, so `-firstTop` pixels
  // of grid lie above the viewport — that many rows of stride gives the first
  // item on screen. (No `window.scrollY` term: `firstTop` is already relative to
  // the viewport, so it encodes the scroll offset on its own.)
  const rowsAbove = Math.round(-firstTop / rowH);
  const viewportFirst = Math.max(0, firstIndex + rowsAbove * cols);
  const wanted = Math.max(0, Math.min(viewportFirst - behindCount, itemCount - windowCount));
  // Align the start down to a full row so the top spacer is exact, but not the
  // end: at the bottom that would leave the last items unmounted for good.
  return { start: wanted - (wanted % cols), end: Math.min(itemCount, wanted + windowCount) };
}

/** Heights of the spacers standing in for the items outside `range`. */
export function spacerHeights(
  itemCount: number,
  range: GalleryRange,
  { cols, rowH }: GalleryGeometry
): { top: number; bottom: number } {
  return {
    top: Math.floor(range.start / cols) * rowH,
    bottom: Math.ceil(Math.max(0, itemCount - range.end) / cols) * rowH
  };
}
