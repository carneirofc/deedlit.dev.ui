import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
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

  it("ends the font theme entries in a generic family", () => {
    const core = read("styles/styles-core.css");
    assert.match(core, /--font-sans: var\(--font-display\),[^;]*\bsans-serif;/);
    assert.match(core, /--font-mono: var\(--font-mono\),[^;]*\bmonospace;/);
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

describe("names used by the components", () => {
  // Comments mention CSS names too, so strip them first.
  const sources = readdirSync(new URL("./", import.meta.url), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.(stories|test)\./.test(file))
    .map((file) => ({
      file,
      code: read(`src/${file}`).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "")
    }));
  const core = read("styles/styles-core.css");

  it("only reads CSS variables that styles-core.css defines", () => {
    const defined = new Set([...core.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    const missing = sources.flatMap(({ file, code }) =>
      [...code.matchAll(/(?:var\(|-\()(--[\w-]+)/g)]
        .filter((m) => !defined.has(m[1]))
        .map((m) => `${file}: ${m[1]}`)
    );
    assert.deepEqual(missing, []);
  });

  // `bg-ui-*` and friends exist only as `--color-ui-*` / `--shadow-ui-*` theme
  // entries. `border-ui-*` also exists as plain classes, which Tailwind cannot
  // combine with a variant: `hover:border-ui-active` compiles to nothing.
  it("only uses ui-* colour classes that compile", () => {
    const classes =
      /(?<![\w-])((?:[^\s"'`:]+:)*)((?:bg|text|border|ring|divide|outline|shadow|fill|stroke)-(ui-[a-z-]+))(?![\w-])/g;
    const missing = sources.flatMap(({ file, code }) =>
      [...code.matchAll(classes)]
        .filter(([, variants, name, token]) => {
          const inTheme = core.includes(`--color-${token}:`) || core.includes(`--shadow-${token}:`);
          return !(inTheme || (variants === "" && core.includes(`.${name} {`)));
        })
        .map(([match]) => `${file}: ${match}`)
    );
    assert.deepEqual(missing, []);
  });
});
