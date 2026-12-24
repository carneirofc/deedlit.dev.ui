import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const importsOf = (css: string) => [...css.matchAll(/@import\s+"([^"]+)"/g)].map((m) => m[1]);

describe("stylesheets", () => {
  it("keeps styles-core.css free of remote requests", () => {
    const core = read("styles/styles-core.css");
    assert.doesNotMatch(core, /@font-face\s*\{|@import|url\(|https?:/);
    assert.match(core, /--ui-ink:/);
  });

  it("composes styles.css from the fonts and the core only", () => {
    const css = read("styles/styles.css");
    assert.deepEqual(importsOf(css), ["./fonts.css", "./styles-core.css"]);
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]+;/g, "");
    assert.equal(rules.trim(), "");
    assert.equal(read("styles/fonts.css").match(/@font-face\s*\{/g)?.length, 6);
  });

  it("publishes every stylesheet and marks it as a side effect", () => {
    assert.equal(pkg.exports["./styles.css"].default, "./styles/styles.css");
    assert.equal(pkg.exports["./styles-core.css"].default, "./styles/styles-core.css");
    for (const file of ["fonts.css", "styles-core.css", "styles.css"]) {
      assert.ok(pkg.files.includes(`styles/${file}`), `files: ${file}`);
      assert.ok(pkg.sideEffects.includes(`./styles/${file}`), `sideEffects: ${file}`);
    }
  });
});
