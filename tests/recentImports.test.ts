import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RECENT_WINDOW_MS,
  detectNewFamilies,
  pruneRecentImports,
  recentImportNames,
  recordRecentImports,
} from "../src/lib/recentImports.ts";

test("recordRecentImports keeps fonts within 7 days and prunes older ones", () => {
  const now = 1_700_000_000_000;
  const expired = now - RECENT_WINDOW_MS - 1;
  const within = now - RECENT_WINDOW_MS + 60_000;

  const updated = recordRecentImports(
    { OldFont: expired, RecentFont: within },
    ["NewFont"],
    now,
  );

  assert.equal("OldFont" in updated, false);
  assert.equal(updated.RecentFont, within);
  assert.equal(updated.NewFont, now);
  assert.deepEqual(recentImportNames(updated, now), ["NewFont", "RecentFont"]);
});

test("pruneRecentImports removes uninstalled families", () => {
  const now = 1_700_000_000_000;
  const alive = new Set(["KeepMe"]);
  const pruned = pruneRecentImports({ KeepMe: now, Removed: now }, alive, now);
  assert.deepEqual(Object.keys(pruned), ["KeepMe"]);
});

test("detectNewFamilies finds new watched-folder and user fonts while ignoring system fonts", () => {
  const prevPaths = new Set(["/Users/me/Library/Fonts/Existing.ttf"]);
  const nextFonts = [
    { path: "/Users/me/Library/Fonts/Existing.ttf", family: "Existing", source: "managed" },
    { path: "/System/Library/Fonts/Sys.ttf", family: "SysFont", source: "system" },
    { path: "/Users/me/Watched/NewSans-Regular.otf", family: "NewSans", source: "user" },
    { path: "/Users/me/Watched/NewSans-Bold.otf", family: "NewSans", source: "user" },
    { path: "/Users/me/Library/Fonts/OnlineMono.ttf", family: "OnlineMono", source: "managed" },
  ];

  assert.deepEqual(detectNewFamilies(prevPaths, nextFonts), ["NewSans", "OnlineMono"]);
});
