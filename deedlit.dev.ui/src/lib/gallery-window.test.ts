import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { measureGeometry, spacerHeights, windowAround } from "./gallery-window.ts";

/** Rects of `count` cards laid out row-major, as the browser would report them. */
const layout = (count: number, cols: number, rowH: number, top = 0) =>
  Array.from({ length: count }, (_, i) => {
    const y = top + Math.floor(i / cols) * rowH;
    return { left: (i % cols) * 100.2, top: y, bottom: y + rowH };
  });

describe("measureGeometry", () => {
  it("counts columns and averages the row stride", () => {
    assert.deepEqual(measureGeometry(layout(12, 4, 50, -200)), { cols: 4, rowH: 50 });
    assert.deepEqual(measureGeometry(layout(3, 1, 20)), { cols: 1, rowH: 20 });
  });

  it("counts a partly filled last row as a row", () => {
    assert.deepEqual(measureGeometry(layout(10, 4, 50)), { cols: 4, rowH: 50 });
  });

  it("never reports a zero stride for cards without layout", () => {
    assert.equal(measureGeometry([{ left: 0, top: 0, bottom: 0 }]).rowH, 1);
  });
});

describe("windowAround", () => {
  const base = {
    itemCount: 500,
    windowCount: 200,
    behindCount: 80,
    firstIndex: 0,
    geometry: { cols: 6, rowH: 100 }
  };

  it("starts at the top while the viewport is above the items", () => {
    assert.deepEqual(windowAround({ ...base, firstTop: 300 }), { start: 0, end: 200 });
  });

  it("keeps items mounted behind the viewport, aligned to a full row", () => {
    // 30 rows above: first item on screen is 180; 180 - 80 = 100, aligned to 96.
    assert.deepEqual(windowAround({ ...base, firstTop: -3000 }), { start: 96, end: 300 });
  });

  it("measures from the first mounted card, not from the first item", () => {
    const moved = windowAround({ ...base, firstIndex: 96, firstTop: -1400 });
    assert.deepEqual(moved, windowAround({ ...base, firstTop: -3000 }));
  });

  it("reaches the last item for any column count", () => {
    for (let cols = 1; cols <= 12; cols++) {
      const geometry = { cols, rowH: 100 };
      const { start, end } = windowAround({ ...base, geometry, firstTop: -1e6 });
      assert.equal(start % cols, 0, `${cols} columns: start`);
      assert.equal(end, 500, `${cols} columns: end`);
    }
  });
});

describe("spacerHeights", () => {
  it("stands in for the rows outside the window", () => {
    const geometry = { cols: 6, rowH: 100 };
    assert.deepEqual(spacerHeights(500, { start: 96, end: 296 }, geometry), {
      top: 1600,
      bottom: 3400
    });
    assert.deepEqual(spacerHeights(500, { start: 0, end: 500 }, geometry), { top: 0, bottom: 0 });
  });
});
