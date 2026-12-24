// tsc emits the extensionless relative imports of `src/` as they are, but Node
// and TypeScript's `node16` / `nodenext` resolution need the file extension, in
// the declarations too: without it a consumer's types silently become `any`.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// `from "./x"`, `import "./x"`, `import("./x")`
const RELATIVE_SPECIFIER = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g;

/** Add `.js` to every relative import in `distDir`; throws if a target is missing. */
export function fixEsmImports(distDir) {
  const files = readdirSync(distDir, { recursive: true }).filter((f) => /\.(js|d\.ts)$/.test(f));
  for (const file of files) {
    const path = join(distDir, file);
    const source = readFileSync(path, "utf8");
    const updated = source.replace(RELATIVE_SPECIFIER, (_, keyword, quote, specifier) => {
      const target = /\.(js|mjs|cjs|json)$/.test(specifier) ? specifier : `${specifier}.js`;
      if (!existsSync(join(dirname(path), target))) {
        throw new Error(`${file}: cannot resolve "${specifier}"`);
      }
      return `${keyword}${quote}${target}${quote}`;
    });
    if (updated !== source) writeFileSync(path, updated, "utf8");
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fixEsmImports(fileURLToPath(new URL("../dist", import.meta.url)));
}
