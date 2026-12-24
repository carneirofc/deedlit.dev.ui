"use client";

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  type GalleryGeometry,
  type GalleryRange,
  measureGeometry,
  spacerHeights,
  windowAround
} from "./gallery-window";

// These defaults apply when the caller passes no `windowing`.
const DEFAULT_WINDOW_PAGES = 5;
const DEFAULT_WINDOW_PAGE_SIZE = 60;

const sameRange = (a: GalleryRange, b: GalleryRange) => a.start === b.start && a.end === b.end;

/**
 * The Gallery's sliding window. Only a contiguous window of items around the
 * viewport is mounted; everything above/below is collapsed into a spacer that
 * holds the scroll height. The window keeps ~2 pages above and below whatever's
 * on screen (5 pages total by default), so paging arbitrarily deep never grows
 * the DOM — which is what jammed the grid once enough pages had accumulated. It
 * engages automatically once there are more items than fit one window, and is a
 * no-op below that.
 *
 * Mounted cards must carry `data-gallery-item` and their absolute `data-index`.
 */
export function useGalleryWindow(options: {
  itemCount: number;
  /** Identity of the first item; a change re-anchors the window to the top. */
  firstKey: string;
  /** Changing it means the grid geometry changed (e.g. the view mode). */
  layoutKey: string;
  /** `false` mounts every item. */
  windowed: boolean;
  pages?: number;
  pageSize?: number;
}): {
  containerRef: RefObject<HTMLDivElement | null>;
  range: GalleryRange;
  top: number;
  bottom: number;
} {
  const { itemCount, firstKey, layoutKey, windowed } = options;
  const { pages = DEFAULT_WINDOW_PAGES, pageSize = DEFAULT_WINDOW_PAGE_SIZE } = options;
  const windowCount = pages * pageSize;
  const behindCount = Math.floor((pages - 1) / 2) * pageSize;
  const enabled = windowed && itemCount > windowCount;

  const containerRef = useRef<HTMLDivElement | null>(null);
  // Live grid geometry measured from the DOM, so spacer heights stay exact for
  // the windowed grid / list views without us hard-coding any column scheme.
  const geometryRef = useRef<GalleryGeometry>({ cols: 1, rowH: 0 });
  const [measured, setMeasured] = useState<GalleryRange>({ start: 0, end: 0 });
  const prevFirstKey = useRef<string | null>(null);

  const updateRange = useCallback((next: GalleryRange) => {
    setMeasured((prev) => (sameRange(prev, next) ? prev : next));
  }, []);

  // Re-derive the window from the current scroll position. Reads geometry fresh
  // from the rendered cards each time (cards carry their absolute index), so it
  // works for any column count / density and self-corrects after a resize.
  const recompute = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (itemCount <= windowCount) {
      updateRange({ start: 0, end: itemCount });
      return;
    }
    const cards = el.querySelectorAll<HTMLElement>("[data-gallery-item]");
    if (cards.length === 0) return;
    const rects = Array.from(cards, (c) => c.getBoundingClientRect());
    geometryRef.current = measureGeometry(rects);
    updateRange(
      windowAround({
        itemCount,
        windowCount,
        behindCount,
        firstIndex: Number(cards[0].dataset.index) || 0,
        firstTop: rects[0].top,
        geometry: geometryRef.current
      })
    );
  }, [itemCount, windowCount, behindCount, updateRange]);

  // rAF-coalesced recompute: many scroll / resize / mutation signals collapse to
  // one measure per frame. Shared by the scroll + resize listeners, the resize
  // observer, and the re-anchor path so they can't stack redundant work.
  const rafRef = useRef(0);
  const scheduleRecompute = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      recompute();
    });
  }, [recompute]);
  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  // A new result set (or a head splice that changes the first item) re-anchors the
  // window to the top; otherwise re-derive it from scroll. Layout effect so the
  // window + spacers are right before paint (no flash, no premature load-more).
  // biome-ignore lint/correctness/useExhaustiveDependencies: layoutKey is not read here, but a change means new grid geometry, so the window must be re-derived.
  useLayoutEffect(() => {
    if (!enabled) {
      updateRange({ start: 0, end: itemCount });
      prevFirstKey.current = firstKey;
      return;
    }
    if (firstKey !== prevFirstKey.current) {
      prevFirstKey.current = firstKey;
      updateRange({ start: 0, end: Math.min(itemCount, windowCount) });
      // A remount or head splice can commit with the page already scrolled down
      // (browser scroll restoration on nav). Re-derive from the real scroll next
      // frame so the window tracks the viewport instead of staying at the top
      // showing a blank spacer.
      scheduleRecompute();
      return;
    }
    recompute();
  }, [
    enabled,
    firstKey,
    itemCount,
    windowCount,
    layoutKey,
    recompute,
    scheduleRecompute,
    updateRange
  ]);

  // Follow the scroll while windowed (rAF-coalesced), re-derive on viewport
  // resize, and — via a ResizeObserver on the grid — whenever the grid's own
  // height changes (cards growing as their images decode, captions wrapping, a
  // column-count breakpoint). Without the observer the window could stay parked
  // over stale geometry, mounting a slice that no longer overlaps the viewport.
  // The mount-time call honours a scroll position already in place at mount
  // (nav restore) even if no scroll event ever fires.
  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    window.addEventListener("scroll", scheduleRecompute, { passive: true });
    window.addEventListener("resize", scheduleRecompute);
    const ro =
      el && typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleRecompute) : null;
    ro?.observe(el as Element);
    scheduleRecompute();
    return () => {
      window.removeEventListener("scroll", scheduleRecompute);
      window.removeEventListener("resize", scheduleRecompute);
      ro?.disconnect();
    };
  }, [enabled, scheduleRecompute]);

  if (!enabled) return { containerRef, range: { start: 0, end: itemCount }, top: 0, bottom: 0 };

  // Before the first measure fall back to the leading window so the first paint
  // is never blank.
  const range =
    measured.end > measured.start ? measured : { start: 0, end: Math.min(itemCount, windowCount) };
  return { containerRef, range, ...spacerHeights(itemCount, range, geometryRef.current) };
}
