import { test } from "node:test";
import assert from "node:assert/strict";
import { filterAndSortFamilies, type SearchableFamily } from "../src/lib/search.ts";

function makeFamily(name: string): SearchableFamily {
  return {
    name,
    faces: [],
    styleCount: 1,
    webOnly: false,
    formats: ["ttf"],
    isVariable: false,
    active: true,
    partial: false,
    deactivatable: true,
    tags: [],
    totalSize: 1000,
    foundry: null,
    classification: "sans",
    scripts: ["latin"],
    features: [],
    glyphCount: 256,
  };
}

const baseParams = {
  collections: { Brand: ["Inter"] },
  favorites: ["Inter"],
  sessionActivated: [],
  recentlyUsed: ["Roboto"],
  lastImported: [],
  extraDirs: ["/Users/apple/MyFonts"],
  notes: {},
  classFilter: [],
  scriptFilter: [],
  formatFilter: [],
  featureFilter: [],
  sourceFilter: "all" as const,
  charFilter: "",
  charMatches: null,
  variableOnly: false,
  toggleableOnly: false,
  sort: "name" as const,
};

test("search is global regardless of active tab", () => {
  const families = [makeFamily("Inter"), makeFamily("Roboto"), makeFamily("JetBrains Mono")];
  const res = filterAndSortFamilies(families, {
    ...baseParams,
    nav: { kind: "favorites" },
    search: "roboto",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["Roboto"],
  );
});

test("parked tab includes deactivated installed fonts and excludes watched-folder fonts", () => {
  const installedInactive = {
    ...makeFamily("InstalledOff"),
    active: false,
    faces: [
      {
        id: "1",
        path: "/Users/apple/Library/Fonts/InstalledOff.ttf",
        previewPath: "/Users/apple/Library/Application Support/ZFontManager/Deactivated/InstalledOff.ttf",
        faceIndex: 0,
        family: "InstalledOff",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: false,
      },
    ],
  };
  const watchedInactive = {
    ...makeFamily("WatchedOff"),
    active: false,
    faces: [
      {
        ...installedInactive.faces[0],
        id: "2",
        path: "/Users/apple/MyFonts/WatchedOff.ttf",
        previewPath: null,
        family: "WatchedOff",
      },
    ],
  };
  const res = filterAndSortFamilies([installedInactive, watchedInactive], {
    ...baseParams,
    nav: { kind: "parked" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["InstalledOff"],
  );
});

test("library tab shows system and installed fonts while excluding watched-folder fonts, and global search still finds them", () => {
  const sysOrInstalled = {
    ...makeFamily("SystemOrUser"),
    faces: [
      {
        id: "sys1",
        path: "/Users/apple/Library/Fonts/SystemOrUser.ttf",
        previewPath: null,
        faceIndex: 0,
        family: "SystemOrUser",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: true,
      },
    ],
  };
  const watchedOnly = {
    ...makeFamily("WatchedOnly"),
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w1",
        path: "/Users/apple/MyFonts/WatchedOnly.ttf",
        family: "WatchedOnly",
      },
    ],
  };

  const libRes = filterAndSortFamilies([sysOrInstalled, watchedOnly], {
    ...baseParams,
    nav: { kind: "library" },
    search: "",
  });
  assert.deepEqual(
    libRes.map((f) => f.name),
    ["SystemOrUser"],
  );

  const searchRes = filterAndSortFamilies([sysOrInstalled, watchedOnly], {
    ...baseParams,
    nav: { kind: "library" },
    search: "watched",
  });
  assert.deepEqual(
    searchRes.map((f) => f.name),
    ["WatchedOnly"],
  );
});

test("search tab shows all matching fonts globally", () => {
  const families = [makeFamily("Inter"), makeFamily("Roboto")];
  const res = filterAndSortFamilies(families, {
    ...baseParams,
    nav: { kind: "search" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["Inter", "Roboto"],
  );
});

test("non-search tab scopes normally when search is empty", () => {
  const families = [makeFamily("Inter"), makeFamily("Roboto")];
  const res = filterAndSortFamilies(families, {
    ...baseParams,
    nav: { kind: "favorites" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["Inter"],
  );
});

test("recentlyUsed tab filters to recently used families", () => {
  const families = [makeFamily("Inter"), makeFamily("Roboto")];
  const res = filterAndSortFamilies(families, {
    ...baseParams,
    nav: { kind: "recentlyUsed" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["Roboto"],
  );
});

test("parked tab includes deactivated installed fonts and excludes watched-folder fonts", () => {
  const installedInactive = {
    ...makeFamily("InstalledOff"),
    active: false,
    faces: [
      {
        id: "1",
        path: "/Users/apple/Library/Fonts/InstalledOff.ttf",
        previewPath: "/Users/apple/Library/Application Support/ZFontManager/Deactivated/InstalledOff.ttf",
        faceIndex: 0,
        family: "InstalledOff",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: false,
      },
    ],
  };
  const watchedInactive = {
    ...makeFamily("WatchedOff"),
    active: false,
    faces: [
      {
        ...installedInactive.faces[0],
        id: "2",
        path: "/Users/apple/MyFonts/WatchedOff.ttf",
        previewPath: null,
        family: "WatchedOff",
      },
    ],
  };
  const res = filterAndSortFamilies([installedInactive, watchedInactive], {
    ...baseParams,
    nav: { kind: "parked" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["InstalledOff"],
  );
});

test("library tab shows system and installed fonts while excluding watched-folder fonts, and global search still finds them", () => {
  const sysOrInstalled = {
    ...makeFamily("SystemOrUser"),
    faces: [
      {
        id: "sys1",
        path: "/Users/apple/Library/Fonts/SystemOrUser.ttf",
        previewPath: null,
        faceIndex: 0,
        family: "SystemOrUser",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: true,
      },
    ],
  };
  const watchedOnly = {
    ...makeFamily("WatchedOnly"),
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w1",
        path: "/Users/apple/MyFonts/WatchedOnly.ttf",
        family: "WatchedOnly",
      },
    ],
  };

  const libRes = filterAndSortFamilies([sysOrInstalled, watchedOnly], {
    ...baseParams,
    nav: { kind: "library" },
    search: "",
  });
  assert.deepEqual(
    libRes.map((f) => f.name),
    ["SystemOrUser"],
  );

  const searchRes = filterAndSortFamilies([sysOrInstalled, watchedOnly], {
    ...baseParams,
    nav: { kind: "library" },
    search: "watched",
  });
  assert.deepEqual(
    searchRes.map((f) => f.name),
    ["WatchedOnly"],
  );
});

test("activated tab includes active watched-folder fonts and excludes system/installed library fonts", () => {
  const sysOrInstalled = {
    ...makeFamily("SystemOrUser"),
    active: true,
    faces: [
      {
        id: "sys-act",
        path: "/Users/apple/Library/Fonts/SystemOrUser.ttf",
        previewPath: null,
        faceIndex: 0,
        family: "SystemOrUser",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: true,
      },
    ],
  };
  const watchedActive = {
    ...makeFamily("WatchedActive"),
    active: true,
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w-act",
        path: "/Users/apple/MyFonts/WatchedActive.ttf",
        family: "WatchedActive",
      },
    ],
  };
  const watchedInactive = {
    ...makeFamily("WatchedInactive"),
    active: false,
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w-inact",
        path: "/Users/apple/MyFonts/WatchedInactive.ttf",
        family: "WatchedInactive",
        active: false,
      },
    ],
  };

  const res = filterAndSortFamilies([sysOrInstalled, watchedActive, watchedInactive], {
    ...baseParams,
    nav: { kind: "activated" },
    search: "",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["WatchedActive"],
  );
});

test("activatedAll tab includes both active watched-folder fonts and session-activated fonts", () => {
  const sysOrInstalled = {
    ...makeFamily("SystemOrUser"),
    active: true,
    faces: [
      {
        id: "sys-all",
        path: "/Users/apple/Library/Fonts/SystemOrUser.ttf",
        previewPath: null,
        faceIndex: 0,
        family: "SystemOrUser",
        style: "Regular",
        postscriptName: null,
        foundry: null,
        license: null,
        licenseUrl: null,
        format: "ttf" as const,
        isVariable: false,
        axes: [],
        weight: 400,
        italic: false,
        monospaced: false,
        classification: "sans" as const,
        scripts: ["latin"],
        features: [],
        glyphCount: 100,
        fileSize: 1000,
        source: "user" as const,
        installable: true,
        deactivatable: true,
        active: true,
      },
    ],
  };
  const watchedActive = {
    ...makeFamily("WatchedActive"),
    active: true,
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w-all-act",
        path: "/Users/apple/MyFonts/WatchedActive.ttf",
        family: "WatchedActive",
      },
    ],
  };
  const sessionFont = {
    ...makeFamily("SessionFont"),
    active: true,
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w-all-sess",
        path: "/Users/apple/MyFonts/SessionFont.ttf",
        family: "SessionFont",
      },
    ],
  };
  const watchedInactive = {
    ...makeFamily("WatchedInactive"),
    active: false,
    faces: [
      {
        ...sysOrInstalled.faces[0],
        id: "w-all-inact",
        path: "/Users/apple/MyFonts/WatchedInactive.ttf",
        family: "WatchedInactive",
        active: false,
      },
    ],
  };

  const res = filterAndSortFamilies(
    [sysOrInstalled, watchedActive, sessionFont, watchedInactive],
    {
      ...baseParams,
      sessionActivated: ["SessionFont"],
      nav: { kind: "activatedAll" },
      search: "",
    },
  );
  assert.deepEqual(
    res.map((f) => f.name),
    ["SessionFont", "WatchedActive"],
  );
});

test("global search matches collection names even without tags", () => {
  const families = [makeFamily("Inter"), makeFamily("Roboto")];
  const res = filterAndSortFamilies(families, {
    ...baseParams,
    collections: { Online: ["Roboto"] },
    nav: { kind: "library" },
    search: "online",
  });
  assert.deepEqual(
    res.map((f) => f.name),
    ["Roboto"],
  );
});
