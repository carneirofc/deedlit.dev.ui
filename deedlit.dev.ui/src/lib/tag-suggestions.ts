// Pure rules behind TagSelect's dropdown. Tags compare case-insensitively.

/** Whether `tag` is in `tags`, ignoring case. */
export function hasTag(tags: readonly string[], tag: string): boolean {
  return tags.some((t) => t.toLowerCase() === tag.toLowerCase());
}

/**
 * Suggestions to offer, in the order given: those containing `query` (every one
 * when it is blank), without duplicates or already-selected tags.
 */
export function filterSuggestions(options: {
  pool: readonly string[];
  selected: readonly string[];
  query: string;
  limit: number;
}): string[] {
  const { pool, selected, query, limit } = options;
  const q = query.trim().toLowerCase();
  const seen = new Set(selected.map((tag) => tag.toLowerCase()));
  const out: string[] = [];
  for (const suggestion of pool) {
    const key = suggestion.toLowerCase();
    if (seen.has(key) || !key.includes(q)) continue;
    seen.add(key);
    out.push(suggestion);
    if (out.length >= limit) break;
  }
  return out;
}
