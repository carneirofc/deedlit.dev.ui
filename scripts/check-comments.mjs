import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseSync } from "vite";

const BASELINE = new URL("./comment-baseline.json", import.meta.url);
const DIRECTIVE =
  /^(?:\/\/\/\s*<|\/[/*]+!?\s*(?:eslint|biome-ignore|oxlint|prettier-ignore|@ts-|@vite-ignore|@__|#__|webpack|@jsx|@license|@preserve|SPDX-|v8 ignore|c8 ignore|istanbul ignore))/;

function trackedSourceFiles() {
  const patterns = ["*.ts", "*.tsx", "*.mts", "*.cts", "*.js", "*.jsx", "*.mjs", "*.cjs"];
  return execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z", ...patterns], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  })
    .split("\0")
    .filter((path) => path && existsSync(path))
    .sort();
}

function comments(path) {
  const text = readFileSync(path, "utf8");
  const parsed = parseSync(path, text);
  if (parsed.errors.length > 0) {
    throw new Error(`${path}: ${parsed.errors[0].message}`);
  }
  return parsed.comments
    .map(({ start, end }) => ({ start, comment: text.slice(start, end) }))
    .filter(({ comment }) => !(comment.startsWith("#!") || DIRECTIVE.test(comment)))
    .map(({ start, comment }) => ({
      line: text.slice(0, start).split("\n").length,
      text: comment.split("\n", 1)[0]
    }));
}

const found = new Map(trackedSourceFiles().map((path) => [path, comments(path)]));
const counts = Object.fromEntries(
  [...found].filter(([, items]) => items.length > 0).map(([path, items]) => [path, items.length])
);

if (process.argv.includes("--update")) {
  writeFileSync(BASELINE, `${JSON.stringify(counts, null, 2)}\n`);
} else {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));
  const regressions = Object.entries(counts).filter(
    ([path, count]) => count > (baseline[path] ?? 0)
  );
  for (const [path, count] of regressions) {
    process.exitCode = 1;
    console.error(
      `${path}: ${count} comments, ${baseline[path] ?? 0} allowed. Rename or restructure instead.`
    );
    for (const { line, text } of found.get(path)) {
      console.error(`  ${path}:${line}: ${text}`);
    }
  }
}
