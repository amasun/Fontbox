import type { FontFace } from "./ipc";
import type { LocaleCode } from "./i18n.ts";
import { folderLabel, inFolder } from "./folders.ts";
import { autoSampleForScripts } from "./samplePresets.ts";

export interface FamilyActivation {
  active: boolean;
  partial: boolean;
  activeCount: number;
}

export interface StyleGroup {
  key: string;
  style: string;
  weight: number;
  italic: boolean;
  faces: FontFace[];
  lead: FontFace;
  formats: string[];
  webOnly: boolean;
  deactivatable: boolean;
  active: boolean;
  partial: boolean;
}

const FORMAT_RANK: Record<string, number> = { otf: 0, ttf: 1, woff2: 2, woff: 3 };

export const isWebFormat = (format: string) => format === "woff" || format === "woff2";

export function previewText(
  sample: string,
  fallback: string,
  uppercase: boolean,
  scripts?: readonly string[],
  locale: LocaleCode = "en",
): string {
  const trimmed = sample.trim();
  const text =
    trimmed ||
    (scripts && scripts.length > 0
      ? autoSampleForScripts(scripts, locale, fallback)
      : fallback);
  return uppercase ? text.toLocaleUpperCase() : text;
}

export function sortFormats(formats: string[]): string[] {
  return [...formats].sort((a, b) => (FORMAT_RANK[a] ?? 9) - (FORMAT_RANK[b] ?? 9));
}

export function formatLabel(formats: string[], max = 3): string {
  const shown = formats.slice(0, max).map((f) => f.toUpperCase()).join(" · ");
  const hidden = formats.length - max;
  return hidden > 0 ? `${shown} +${hidden}` : shown;
}

export function familyActivation(faces: FontFace[]): FamilyActivation {
  const byStyle = new Map<string, boolean>();
  for (const face of faces) {
    if (face.installable === false) continue;
    const key = styleKey(face);
    byStyle.set(key, (byStyle.get(key) ?? false) || face.active);
  }
  const total = byStyle.size;
  let activeCount = 0;
  for (const isOn of byStyle.values()) {
    if (isOn) activeCount++;
  }
  const active = total > 0 && activeCount === total;
  return { active, partial: activeCount > 0 && !active, activeCount };
}

export interface ToggleState {
  active: boolean;
  partial: boolean;
  deactivatable: boolean;
}

export function bulkToggleTarget(items: ToggleState[]): boolean | null {
  const usable = items.filter((f) => f.deactivatable);
  if (usable.length === 0) return null;
  return !usable.some((f) => f.active || f.partial);
}

export function pathsToToggle(faces: FontFace[], active: boolean): string[] {
  const paths = faces
    .filter((f) => f.deactivatable && f.active !== active)
    .map((f) => f.path);
  return [...new Set(paths)];
}

export function styleKey(face: FontFace): string {
  return `${face.weight}|${face.italic ? 1 : 0}|${face.style.trim().toLowerCase()}`;
}

export function hasDuplicateFaces(faces: FontFace[]): boolean {
  const seen = new Map<string, string>();
  for (const face of faces) {
    if (face.installable === false) continue;
    const key = styleKey(face);
    const prev = seen.get(key);
    if (prev !== undefined && prev !== face.path) return true;
    seen.set(key, face.path);
  }
  return false;
}

export interface FamilySourceBadge {
  key: string;
  kind: "watched" | "system" | "managed" | "user";
  label?: string;
  title?: string;
}

export function familySources(
  faces: FontFace[],
  extraDirs: readonly string[],
): FamilySourceBadge[] {
  const seen = new Map<string, FamilySourceBadge>();
  for (const face of faces) {
    const watched = extraDirs.find((dir) => inFolder(face.path, dir));
    if (watched) {
      const key = `watched:${watched}`;
      if (!seen.has(key)) {
        seen.set(key, { key, kind: "watched", label: folderLabel(watched), title: watched });
      }
      continue;
    }
    const key = face.source;
    if (!seen.has(key)) {
      seen.set(key, { key, kind: face.source });
    }
  }
  return [...seen.values()];
}

export function styleGroups(faces: FontFace[]): StyleGroup[] {
  const byKey = new Map<string, FontFace[]>();
  for (const face of faces) {
    const key = styleKey(face);
    const list = byKey.get(key);
    if (list) list.push(face);
    else byKey.set(key, [face]);
  }
  const groups: StyleGroup[] = [];
  for (const [key, list] of byKey) {
    const sorted = [...list].sort(
      (a, b) =>
        Number(b.installable !== false) - Number(a.installable !== false) ||
        (FORMAT_RANK[a.format] ?? 9) - (FORMAT_RANK[b.format] ?? 9),
    );
    const formats = [...new Set(sorted.map((f) => f.format))];
    const state = familyActivation(sorted);
    groups.push({
      key,
      style: sorted[0].style,
      weight: sorted[0].weight,
      italic: sorted[0].italic,
      faces: sorted,
      lead: sorted[0],
      formats,
      webOnly: sorted.every((f) => f.installable === false),
      deactivatable: sorted.some((f) => f.deactivatable),
      active: state.active,
      partial: state.partial,
    });
  }
  return groups.sort((a, b) => a.weight - b.weight || Number(a.italic) - Number(b.italic));
}
