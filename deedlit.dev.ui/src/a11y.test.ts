// Regression tests for accessibility fixes, asserted on server-rendered markup.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type ComponentType, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { loadSource } from "../test/load-source.mjs";

const [activity, tagSelect] = await loadSource("ActivityDock.tsx", "TagSelect.tsx");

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
