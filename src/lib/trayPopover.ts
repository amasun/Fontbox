import { familyActivation, sortFormats } from "./familyState.ts";
import type { FontFace } from "./ipc.ts";

export type TrayFilter = "all" | "active" | "inactive" | "favorites";

export interface TrayFamily {
  name: string;
  faces: FontFace[];
  leadFace: FontFace;
  styleCount: number;
  formats: string[];
  active: boolean;
  partial: boolean;
  deactivatable: boolean;
  favorite: boolean;
  tags: string[];
  foundry: string | null;
}

function pickLeadFace(faces: readonly FontFace[]): FontFace {
  let best = faces[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const face of faces) {
    const score =
      Math.abs(face.weight - 400) +
      (face.italic ? 250 : 0) +
      (face.installable === false ? 500 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = face;
    }
  }
  return best;
}

export function groupTrayFamilies(
  faces: readonly FontFace[],
  favorites: ReadonlySet<string>,
  tags: Record<string, string[]>,
): TrayFamily[] {
  const byFamily = new Map<string, FontFace[]>();
  for (const face of faces) {
    const list = byFamily.get(face.family);
    if (list) list.push(face);
    else byFamily.set(face.family, [face]);
  }

  const out: TrayFamily[] = [];
  for (const [name, list] of byFamily) {
    const act = familyActivation(list);
    const formats = sortFormats([...new Set(list.map((f) => f.format))]);
    const deactivatable = list.some((f) => f.deactivatable);
    const foundry = list.find((f) => f.foundry)?.foundry ?? null;
    out.push({
      name,
      faces: list,
      leadFace: pickLeadFace(list),
      styleCount: list.length,
      formats,
      active: act.active,
      partial: act.partial,
      deactivatable,
      favorite: favorites.has(name),
      tags: tags[name] ?? [],
      foundry,
    });
  }

  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

export function filterTrayFamilies(
  families: readonly TrayFamily[],
  query: string,
  filter: TrayFilter,
): TrayFamily[] {
  const q = query.trim().toLowerCase();

  let filtered = families.filter((f) => {
    if (filter === "active") return f.active || f.partial;
    if (filter === "inactive") return !f.active && !f.partial;
    if (filter === "favorites") return f.favorite;
    return true;
  });

  if (!q) return filtered;

  filtered = filtered.filter((f) => {
    if (f.name.toLowerCase().includes(q)) return true;
    if (f.foundry && f.foundry.toLowerCase().includes(q)) return true;
    if (f.tags.some((t) => t.toLowerCase().includes(q))) return true;
    if (f.faces.some((face) => face.style.toLowerCase().includes(q))) return true;
    return false;
  });

  return [...filtered].sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
    const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}
