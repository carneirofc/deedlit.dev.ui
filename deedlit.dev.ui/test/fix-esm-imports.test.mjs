import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { fixEsmImports } from "../scripts/fix-esm-imports.mjs";

describe("fixEsmImports", () => {
  let dist;
  const write = (file, text) => writeFileSync(join(dist, file), text);
  const read = (file) => readFileSync(join(dist, file), "utf8");

  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "ui-dist-"));
    mkdirSync(join(dist, "lib"));
    write("a.js", "");
    write("lib/b.js", "");
  });
  afterEach(() => rmSync(dist, { recursive: true, force: true }));

  it("adds the extension in modules and declarations", () => {
    write(
      "index.js",
      'export { a } from "./a";\nimport "./lib/b";\nimport { useState } from "react";\n'
    );
    write(
      "index.d.ts",
      'export type { A } from "./a";\nexport declare const b: import("./lib/b").B;\n'
    );
    write("lib/c.d.ts", "import type { A } from '../a';\n");
    fixEsmImports(dist);
    assert.equal(
      read("index.js"),
      'export { a } from "./a.js";\nimport "./lib/b.js";\nimport { useState } from "react";\n'
    );
    assert.equal(
      read("index.d.ts"),
      'export type { A } from "./a.js";\nexport declare const b: import("./lib/b.js").B;\n'
    );
    assert.equal(read("lib/c.d.ts"), "import type { A } from '../a.js';\n");
  });

  it("leaves complete specifiers alone, so it can run twice", () => {
    write("index.js", 'export { a } from "./a.js";\n');
    fixEsmImports(dist);
    fixEsmImports(dist);
    assert.equal(read("index.js"), 'export { a } from "./a.js";\n');
  });

  it("fails on an import that has no file", () => {
    write("index.d.ts", 'export type { X } from "./missing";\n');
    assert.throws(() => fixEsmImports(dist), /index\.d\.ts: cannot resolve "\.\/missing"/);
  });
});
