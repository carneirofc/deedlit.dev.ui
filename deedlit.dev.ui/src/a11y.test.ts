// Regression tests for accessibility and markup fixes, asserted on server-rendered markup.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { type ComponentType, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { loadSource } from "../test/load-source.mjs";

const [activity, gallery, tagSelect, warningList] = await loadSource(
  "ActivityDock.tsx",
  "Gallery.tsx",
  "TagSelect.tsx",
  "WarningList.tsx"
);

const render = (component: ComponentType<never>, props: object) =>
  renderToStaticMarkup(createElement(component as ComponentType<object>, props));

describe("ActivityToasts", () => {
  it("announces settled activities, errors assertively", () => {
    const endedAt = Date.now();
    const html = render(activity.ActivityToasts, {
      activities: [
        { id: "a", label: "Saved", status: "success", endedAt },
        { id: "b", label: "Ingest", status: "error", endedAt }
      ]
    });
    assert.match(html, /role="status"[^>]*data-testid="activity-toast-success"/);
    assert.match(html, /role="alert"[^>]*data-testid="activity-toast-error"/);
  });
});

describe("TagSelect", () => {
  it("does not reference a listbox that is not rendered", () => {
    const html = render(tagSelect.default, { value: [], onChange() {}, suggestions: ["a"] });
    assert.match(html, /role="combobox"/);
    assert.match(html, /aria-expanded="false"/);
    assert.doesNotMatch(html, /aria-controls|role="listbox"/);
  });
});

describe("Gallery", () => {
  it("reveals the hover actions when one of them has keyboard focus", () => {
    const html = render(gallery.default, {
      items: ["x"],
      getKey: (item: string) => item,
      renderMedia: () => "media",
      renderOverlay: () => createElement("button", { type: "button" }, "Delete")
    });
    const overlay = html.match(/<div class="([^"]*)"><button type="button">Delete/)?.[1] ?? "";
    assert.match(overlay, /\bopacity-0\b/);
    assert.match(overlay, /has-focus-visible:opacity-100/);
    assert.match(overlay, /has-focus-visible:pointer-events-auto/);
  });
});

describe("Gallery links", () => {
  const hrefFor = (href: string) =>
    render(gallery.default, {
      items: ["x"],
      getKey: (item: string) => item,
      getHref: () => href,
      renderMedia: () => "media"
    }).match(/ href="([^"]*)"/)?.[1];

  // Gallery passes `getHref` through as is: React 19 (the peer dependency)
  // replaces script URLs, so the component needs no filter of its own.
  it("cannot be used to run a script URL", () => {
    for (const href of ["javascript:alert(1)", " JaVa\nScript:alert(1)"]) {
      assert.match(hrefFor(href) ?? "", /^javascript:throw new Error\(/);
    }
  });

  it("keeps ordinary URLs", () => {
    assert.equal(hrefFor("/image/1"), "/image/1");
    assert.equal(hrefFor("https://example.com/a"), "https://example.com/a");
  });
});

describe("WarningList", () => {
  it("gives repeated warnings distinct keys", () => {
    const element = warningList.default.render({ warnings: ["same", "same"] }, null);
    const keys = element.props.children.map((child: { key: string }) => child.key);
    assert.equal(new Set(keys).size, 2);
  });
});

describe("reduced motion", () => {
  it("pairs every movement transition utility with a motion-reduce override", () => {
    const src = new URL("./", import.meta.url);
    const files = readdirSync(src).filter((f) => f.endsWith(".tsx") && !f.includes(".stories."));
    const offenders = files.flatMap((file) =>
      [...readFileSync(new URL(file, src), "utf8").matchAll(/"[^"\n]*"/g)]
        .map(([literal]) => literal)
        .filter((s) => /\btransition-(all|transform|\[(width|height|transform)[^\]]*\])/.test(s))
        .filter((s) => !/motion-(reduce|safe):transition/.test(s))
        .map((s) => `${file}: ${s}`)
    );
    assert.deepEqual(offenders, []);
  });
});
