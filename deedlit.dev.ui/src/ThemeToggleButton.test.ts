import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { loadSource } from "../test/load-source.mjs";

const [entry, barrel] = await loadSource("theme-toggle.ts", "index.ts");
const { ThemeToggleButton } = entry;

const render = (props: object = {}, children?: string) =>
  renderToStaticMarkup(createElement(ThemeToggleButton, props, children));

describe("ThemeToggleButton", () => {
  it("renders the floating markup unchanged by default", () => {
    assert.equal(
      render({ className: "extra" }),
      '<button type="button" data-testid="theme-toggle-button" aria-label="Toggle theme" ' +
        'aria-pressed="false" class="theme-toggle-btn right-4 top-4 md:right-6 md:top-5 extra" ' +
        'title="Toggle light/dark theme — drag to reposition">' +
        '<svg aria-hidden="true" viewBox="0 0 24 24" ' +
        'class="h-4 w-4 shrink-0 fill-none stroke-current" stroke-width="1.9">' +
        '<path d="M21 12.8A8.9 8.9 0 1 1 11.2 3a7.3 7.3 0 0 0 9.8 9.8z"></path></svg></button>'
    );
    assert.equal(render({ placement: "floating" }), render());
  });

  it("renders inline without the floating class, position or drag hint", () => {
    const html = render({ placement: "inline", className: "ml-auto" });
    assert.match(html, /class="theme-toggle-inline ml-auto"/);
    assert.match(html, /title="Toggle light\/dark theme"/);
    assert.doesNotMatch(html, /theme-toggle-btn|style=|drag/);
  });

  it("accepts label, title and children", () => {
    const html = render({ label: "Dark mode", title: "Switch" }, "Moon");
    assert.match(html, /aria-label="Dark mode"/);
    assert.match(html, /title="Switch"/);
    assert.match(html, />Moon<\/button>$/);
    assert.doesNotMatch(html, /<svg/);
  });

  it("leaves a per-theme label and title to the client, without aria-pressed", () => {
    const text = { light: "Go dark", dark: "Go light" };
    const html = render({ label: text, title: text }, "Go dark");
    assert.doesNotMatch(html, /aria-label|aria-pressed|title=/);
    assert.match(html, />Go dark<\/button>$/);
  });
});

describe("./theme-toggle entry", () => {
  it("exposes the same component as the barrel", () => {
    assert.equal(ThemeToggleButton, barrel.ThemeToggleButton);
    assert.equal(entry.default, ThemeToggleButton);
  });

  it("is exported with the same conditions as the barrel", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    assert.deepEqual(pkg.exports["./theme-toggle"], {
      source: "./src/theme-toggle.ts",
      types: "./dist/theme-toggle.d.ts",
      import: "./dist/theme-toggle.js",
      default: "./dist/theme-toggle.js"
    });
    assert.deepEqual(Object.keys(pkg.exports["./theme-toggle"]), Object.keys(pkg.exports["."]));
  });
});
