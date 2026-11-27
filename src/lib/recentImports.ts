export const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function recordRecentImports(
  current: Record<string, number>,
  added: readonly string[],
  now = Date.now(),
  windowMs = RECENT_WINDOW_MS,
): Record<string, number> {
  const next = pruneRecentImports(current, undefined, now, windowMs);
  for (const family of added) {
    const clean = family.trim();
    if (clean) next[clean] = now;
  }
  return next;
}

export function pruneRecentImports(
  current: Record<string, number>,
  aliveFamilies?: ReadonlySet<string>,
  now = Date.now(),
  windowMs = RECENT_WINDOW_MS,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [family, ts] of Object.entries(current)) {
    if (typeof ts !== "number" || !Number.isFinite(ts)) continue;
    if (now - ts > windowMs) continue;
    if (aliveFamilies && !aliveFamilies.has(family)) continue;
    out[family] = ts;
  }
  return out;
}

export function recentImportNames(
  current: Record<string, number>,
  now = Date.now(),
  windowMs = RECENT_WINDOW_MS,
): string[] {
  return Object.entries(current)
    .filter(([, ts]) => typeof ts === "number" && Number.isFinite(ts) && now - ts <= windowMs)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([family]) => family);
}

export function detectNewFamilies(
  prevPaths: ReadonlySet<string>,
  nextFonts: readonly { path: string; family: string; source: string }[],
): string[] {
  const families: string[] = [];
  const seen = new Set<string>();
  for (const face of nextFonts) {
    if (face.source === "system") continue;
    if (prevPaths.has(face.path)) continue;
    if (!seen.has(face.family)) {
      seen.add(face.family);
      families.push(face.family);
    }
  }
  return families;
}
