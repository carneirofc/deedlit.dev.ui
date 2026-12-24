import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { filterSuggestions, hasTag } from "./tag-suggestions.ts";

const filter = (options: Partial<Parameters<typeof filterSuggestions>[0]>) =>
  filterSuggestions({
    pool: ["Night", "neon", "city"],
    selected: [],
    query: "",
    limit: 8,
    ...options
  });

describe("hasTag", () => {
  it("ignores case", () => {
    assert.equal(hasTag(["Neon"], "nEON"), true);
    assert.equal(hasTag(["Neon"], "neo"), false);
  });
});

describe("filterSuggestions", () => {
  it("keeps the given order for a blank query", () => {
    assert.deepEqual(filter({ query: "  " }), ["Night", "neon", "city"]);
  });

  it("matches anywhere in the tag, ignoring case", () => {
    assert.deepEqual(filter({ query: "N" }), ["Night", "neon"]);
    assert.deepEqual(filter({ query: "it" }), ["city"]);
  });

  it("drops selected tags and duplicates that differ only in case", () => {
    assert.deepEqual(filter({ pool: ["Neon", "neon", "NIGHT"], selected: ["night"] }), ["Neon"]);
  });

  it("stops at the limit", () => {
    assert.deepEqual(filter({ limit: 2 }), ["Night", "neon"]);
  });
});
