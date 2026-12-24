import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  applyTheme,
  chooseOppositeTheme,
  loadDragPosition,
  POSITION_STORAGE_KEY,
  parseDragPosition,
  resolveInitialTheme,
  resolveThemeText,
  THEME_STORAGE_KEY,
  type ThemeMode
} from "./theme.ts";

const store = new Map<string, string>();
const attributes = new Map<string, string>();
let systemDark = false;

beforeEach(() => {
  store.clear();
  attributes.clear();
  systemDark = false;
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value)
      },
      matchMedia: () => ({ matches: systemDark })
    },
    document: {
      documentElement: {
        getAttribute: (name: string) => attributes.get(name) ?? null,
        setAttribute: (name: string, value: string) => attributes.set(name, value)
      }
    }
  });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "document");
});

describe("initial theme", () => {
  it("applies the OS preference without persisting it", () => {
    systemDark = true;
    applyTheme(resolveInitialTheme());
    assert.equal(attributes.get("data-theme"), "dark");
    assert.equal(store.size, 0);
  });

  it("keeps following the OS preference on the next visit", () => {
    applyTheme(resolveInitialTheme());
    attributes.clear(); // new page load
    systemDark = true;
    assert.equal(resolveInitialTheme(), "dark");
  });

  it("prefers a stored choice and ignores an invalid one", () => {
    systemDark = true;
    store.set(THEME_STORAGE_KEY, "light");
    assert.equal(resolveInitialTheme(), "light");
    store.set(THEME_STORAGE_KEY, "sepia");
    assert.equal(resolveInitialTheme(), "dark");
  });

  it("falls back to light when a custom reader throws", () => {
    systemDark = true;
    assert.equal(
      resolveInitialTheme(() => {
        throw new Error("blocked");
      }),
      "light"
    );
  });
});

describe("chooseOppositeTheme", () => {
  it("persists the explicit choice", () => {
    assert.equal(chooseOppositeTheme("light"), "dark");
    assert.equal(store.get(THEME_STORAGE_KEY), "dark");
  });

  it("uses a custom writer, and still toggles when it throws", () => {
    const written: ThemeMode[] = [];
    assert.equal(
      chooseOppositeTheme("dark", (theme) => written.push(theme)),
      "light"
    );
    assert.deepEqual(written, ["light"]);
    assert.equal(store.size, 0);
    assert.equal(
      chooseOppositeTheme("dark", () => {
        throw new Error("quota");
      }),
      "light"
    );
  });
});

describe("parseDragPosition", () => {
  it("reads two finite numbers and drops other fields", () => {
    assert.deepEqual(parseDragPosition('{"x":12,"y":-3.5,"z":1}'), { x: 12, y: -3.5 });
  });

  it("rejects anything else", () => {
    // 1e999 is valid JSON and parses to Infinity.
    for (const raw of [
      null,
      "",
      "{oops",
      "null",
      "7",
      "[1,2]",
      '{"x":1}',
      '{"x":"1","y":2}',
      '{"x":null,"y":2}',
      '{"x":1e999,"y":2}'
    ]) {
      assert.equal(parseDragPosition(raw), null, String(raw));
    }
  });

  it("is applied to the stored value", () => {
    store.set(POSITION_STORAGE_KEY, '{"x":1e999,"y":2}');
    assert.equal(loadDragPosition(), null);
    store.set(POSITION_STORAGE_KEY, '{"x":10,"y":20}');
    assert.deepEqual(loadDragPosition(), { x: 10, y: 20 });
  });
});

describe("resolveThemeText", () => {
  const text = { light: "Go dark", dark: "Go light" };

  it("returns a constant text whatever the theme", () => {
    assert.equal(resolveThemeText("Toggle", null), "Toggle");
    assert.equal(resolveThemeText("Toggle", "dark"), "Toggle");
  });

  it("follows the theme, and is absent while the theme is unknown", () => {
    assert.equal(resolveThemeText(text, "light"), "Go dark");
    assert.equal(resolveThemeText(text, "dark"), "Go light");
    assert.equal(resolveThemeText(text, null), undefined);
  });
});
