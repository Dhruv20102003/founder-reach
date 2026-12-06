/**
 * Normalizes semicolon-separated lists (`tech_stack`, `experience`, `education`).
 * Splits on `;`, trims items, deduplicates case-insensitively, and rejoins with `; `.
 */
export function normalizeSemicolonList(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const part of value.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(trimmed);
    }
  }

  return normalized.length > 0 ? normalized.join("; ") : null;
}

/**
 * Splits a semicolon-separated field into normalized lowercase tokens for matching.
 */
export function parseNormalizedListTokens(
  value: string | null | undefined
): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  for (const part of value.split(";")) {
    const token = part.trim().toLowerCase();
    if (token) {
      seen.add(token);
    }
  }
  return Array.from(seen);
}
