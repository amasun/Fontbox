import { inFolder } from "./folders.ts";
import type { Classification, FontFace, FontFormat } from "./ipc.ts";

export interface SearchableFamily {
  name: string;
  faces: FontFace[];
  styleCount: number;
  webOnly: boolean;
  formats: string[];
  isVariable: boolean;
  active: boolean;
  partial: boolean;
  deactivatable: boolean;
  tags: string[];
  totalSize: number;
  foundry: string | null;
  classification: Classification;
  scripts: string[];
  features: string[];
  glyphCount: number;
}

export type SearchNav =
  | { kind: "library" }
  | { kind: "search" }
  | { kind: "trash" }
  | { kind: "about" }
  | { kind: "tag"; tag: string }
  | { kind: "collection"; name: string }
  | { kind: "favorites" }
  | { kind: "activatedAll" }
  | { kind: "activated" }
  | { kind: "activatedSession" }
  | { kind: "recentlyUsed" }
  | { kind: "parked" }
  | { kind: "lastImported" }
  | { kind: "folder"; path: string }
  | { kind: "online" };

export function isWatchedOnlyFamily(
  family: Pick<SearchableFamily, "faces">,
  extraDirs: readonly string[],
): boolean {
  return (
    extraDirs.length > 0 &&
    family.faces.length > 0 &&
    family.faces.every((face) => extraDirs.some((dir) => inFolder(face.path, dir)))
  );
}

export function filterAndSortFamilies<T extends SearchableFamily>(
  families: T[],
  s: {
    collections: Record<string, string[]>;
    favorites: string[];
    sessionActivated: string[];
    recentlyUsed: string[];
    lastImported: string[];
    extraDirs: string[];
    notes: Record<string, string>;
    search: string;
    classFilter: Classification[];
    scriptFilter: string[];
    formatFilter: FontFormat[];
    featureFilter: string[];
    sourceFilter: "all" | "system" | "user";
    charFilter: string;
    charMatches: string[] | null;
    variableOnly: boolean;
    toggleableOnly: boolean;
    nav: SearchNav;
    sort: "name" | "styles" | "size" | "glyphs";
  },
): T[] {
  const q = s.search.trim().toLowerCase();
  let out = families;
  if (s.classFilter.length > 0) {
    out = out.filter((f) => s.classFilter.includes(f.classification));
  }
  if (s.scriptFilter.length > 0) {
    out = out.filter((f) => s.scriptFilter.every((sc) => f.scripts.includes(sc)));
  }
  if (s.formatFilter.length > 0) {
    out = out.filter((f) => f.formats.some((fmt) => s.formatFilter.includes(fmt as FontFormat)));
  }
  if (s.featureFilter.length > 0) {
    out = out.filter((f) => s.featureFilter.every((tag) => f.features.includes(tag)));
  }
  if (s.sourceFilter === "system") {
    out = out.filter((f) => f.faces.length > 0 && f.faces.every((fc) => fc.source === "system"));
  }
  if (s.sourceFilter === "user") {
    out = out.filter((f) => f.faces.some((fc) => fc.source !== "system"));
  }
  if (s.charFilter) {
    const hits = s.charMatches;
    out = hits === null ? [] : out.filter((f) => hits.includes(f.name));
  }
  if (s.variableOnly) {
    out = out.filter((f) => f.isVariable);
  }
  if (s.toggleableOnly) {
    out = out.filter((f) => f.deactivatable);
  }
  const isGlobalSearch = q.length > 0 || s.nav.kind === "search";
  if (!isGlobalSearch) {
    if (s.nav.kind === "library") {
      out = out.filter((f) => !isWatchedOnlyFamily(f, s.extraDirs));
    }
    if (s.nav.kind === "tag") {
      const tag = s.nav.tag;
      out = out.filter((f) => f.tags.includes(tag));
    }
    if (s.nav.kind === "collection") {
      const members = s.collections[s.nav.name] ?? [];
      out = out.filter((f) => members.includes(f.name));
    }
    if (s.nav.kind === "favorites") {
      out = out.filter((f) => s.favorites.includes(f.name));
    }
    if (s.nav.kind === "lastImported") {
      out = out.filter((f) => s.lastImported.includes(f.name));
    }
    if (s.nav.kind === "activatedAll") {
      out = out.filter(
        (f) =>
          s.sessionActivated.includes(f.name) ||
          ((f.active || f.partial) && isWatchedOnlyFamily(f, s.extraDirs)),
      );
    }
    if (s.nav.kind === "activated") {
      out = out.filter(
        (f) =>
          (f.active || f.partial) &&
          !s.sessionActivated.includes(f.name) &&
          isWatchedOnlyFamily(f, s.extraDirs),
      );
    }
    if (s.nav.kind === "activatedSession") {
      out = out.filter((f) => s.sessionActivated.includes(f.name));
    }
    if (s.nav.kind === "recentlyUsed") {
      out = out.filter((f) => s.recentlyUsed.includes(f.name));
    }
    if (s.nav.kind === "parked") {
      out = out.filter(
        (f) =>
          !f.active &&
          !f.webOnly &&
          f.faces.some(
            (face) =>
              !face.active &&
              face.installable !== false &&
              !s.extraDirs.some((dir) => inFolder(face.path, dir)),
          ),
      );
    }
    if (s.nav.kind === "folder") {
      const dir = s.nav.path;
      out = out.filter((f) => f.faces.some((face) => inFolder(face.path, dir)));
    }
  }
  if (q) {
    const matchingCollectionMembers = new Set<string>();
    for (const [name, members] of Object.entries(s.collections)) {
      if (name.toLowerCase().includes(q)) {
        for (const member of members) matchingCollectionMembers.add(member);
      }
    }
    out = out.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.tags.some((t) => t.toLowerCase().includes(q)) ||
        matchingCollectionMembers.has(f.name) ||
        f.formats.some((fmt) => fmt.includes(q)) ||
        (f.foundry?.toLowerCase().includes(q) ?? false) ||
        (s.notes[f.name]?.toLowerCase().includes(q) ?? false),
    );
  }
  switch (s.sort) {
    case "styles":
      out.sort((a, b) => b.styleCount - a.styleCount || a.name.localeCompare(b.name));
      break;
    case "size":
      out.sort((a, b) => b.totalSize - a.totalSize || a.name.localeCompare(b.name));
      break;
    case "glyphs":
      out.sort((a, b) => b.glyphCount - a.glyphCount || a.name.localeCompare(b.name));
      break;
    default:
      out.sort((a, b) => a.name.localeCompare(b.name));
  }
  return out;
}
