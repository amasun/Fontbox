import assert from "node:assert/strict";
import { test } from "node:test";
import type { FontFace } from "../src/lib/ipc.ts";
import { filterTrayFamilies, groupTrayFamilies } from "../src/lib/trayPopover.ts";

function makeFace(overrides: Partial<FontFace> = {}): FontFace {
  const path = overrides.path ?? "/fonts/Inter-Regular.ttf";
  return {
    id: overrides.id ?? `${path}#0`,
    path,
    previewPath: null,
    faceIndex: 0,
    family: "Inter",
    style: "Regular",
    postscriptName: "Inter-Regular",
    foundry: "Rsms",
    license: null,
    licenseUrl: null,
    format: "ttf",
    isVariable: false,
    axes: [],
    weight: 400,
    italic: false,
    monospaced: false,
    classification: "sans",
    scripts: [],
    features: [],
    glyphCount: 0,
    fileSize: 1024,
    source: "user",
    installable: true,
    deactivatable: true,
    active: false,
    ...overrides,
  };
}

test("groupTrayFamilies groups faces, picks 400 non-italic lead face, and tracks partial/active state", () => {
  const faces: FontFace[] = [
    makeFace({ path: "/fonts/Inter-Bold.ttf", family: "Inter", style: "Bold", weight: 700, active: false }),
    makeFace({ path: "/fonts/Inter-Regular.ttf", family: "Inter", style: "Regular", weight: 400, active: true }),
    makeFace({
      path: "/System/Fonts/SF.ttf",
      family: "San Francisco",
      style: "Regular",
      weight: 400,
      source: "system",
      deactivatable: false,
      active: true,
    }),
    makeFace({ path: "/fonts/FiraCode.otf", family: "Fira Code", style: "Regular", format: "otf", active: false }),
  ];

  const grouped = groupTrayFamilies(faces, new Set(["Inter"]), { "Fira Code": ["coding", "mono"] });
  assert.equal(grouped.length, 3);
  assert.deepEqual(
    grouped.map((f) => f.name),
    ["Fira Code", "Inter", "San Francisco"],
  );

  const inter = grouped.find((f) => f.name === "Inter")!;
  assert.equal(inter.leadFace.style, "Regular");
  assert.equal(inter.active, false);
  assert.equal(inter.partial, true);
  assert.equal(inter.favorite, true);
  assert.equal(inter.deactivatable, true);

  const sf = grouped.find((f) => f.name === "San Francisco")!;
  assert.equal(sf.active, true);
  assert.equal(sf.deactivatable, false);
});

test("filterTrayFamilies filters by tab and ranks prefix matches first", () => {
  const faces: FontFace[] = [
    makeFace({ path: "/fonts/Inter.ttf", family: "Inter", active: true }),
    makeFace({ path: "/fonts/JetBrainsMono.ttf", family: "JetBrains Mono", active: false, foundry: "JetBrains" }),
    makeFace({ path: "/fonts/RobotoMono.ttf", family: "Roboto Mono", active: false, foundry: "Google" }),
  ];
  const grouped = groupTrayFamilies(faces, new Set(["Roboto Mono"]), { "JetBrains Mono": ["terminal"] });

  assert.equal(filterTrayFamilies(grouped, "", "active").map((f) => f.name).join(","), "Inter");
  assert.equal(
    filterTrayFamilies(grouped, "", "inactive").map((f) => f.name).join(","),
    "JetBrains Mono,Roboto Mono",
  );
  assert.equal(filterTrayFamilies(grouped, "", "favorites").map((f) => f.name).join(","), "Roboto Mono");

  // Prefix match "Jet" or "Mono" ranking
  const monoHits = filterTrayFamilies(grouped, "mono", "all");
  assert.equal(monoHits.length, 2);

  const robHits = filterTrayFamilies(grouped, "rob", "all");
  assert.deepEqual(robHits.map((f) => f.name), ["Roboto Mono"]);

  // Tag match
  const tagHits = filterTrayFamilies(grouped, "terminal", "all");
  assert.deepEqual(tagHits.map((f) => f.name), ["JetBrains Mono"]);
});
