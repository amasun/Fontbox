import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FONT_SITES, filterFontSites } from "../src/lib/fontSites.ts";

describe("fontSites", () => {
  it("contains unique ids, valid https urls, and non-empty fields", () => {
    assert.ok(FONT_SITES.length >= 15);
    const ids = new Set<string>();
    for (const site of FONT_SITES) {
      assert.ok(site.id.length > 0);
      assert.ok(!ids.has(site.id), `duplicate id: ${site.id}`);
      ids.add(site.id);
      assert.ok(site.url.startsWith("https://"), `invalid url: ${site.url}`);
      assert.ok(site.name.length > 0);
      assert.ok(site.host.length > 0);
      assert.ok(site.monogram.length > 0);
      assert.ok(site.desc.zh.length > 0 && site.desc.en.length > 0);
      assert.ok(site.tags.zh.length > 0 && site.tags.en.length > 0);
    }
  });

  it("includes maoken.com", () => {
    const maoken = FONT_SITES.find((s) => s.id === "maoken");
    assert.ok(maoken);
    assert.equal(maoken.url, "https://www.maoken.com/");
    assert.equal(maoken.category, "cjk");
  });

  it("filters by category and query across Chinese, English, and domains", () => {
    assert.equal(filterFontSites(FONT_SITES, "", "").length, FONT_SITES.length);

    const cjk = filterFontSites(FONT_SITES, "", "cjk");
    assert.ok(cjk.length > 0 && cjk.every((s) => s.category === "cjk"));

    const zhMatch = filterFontSites(FONT_SITES, "猫啃", "");
    assert.equal(zhMatch.length, 1);
    assert.equal(zhMatch[0]?.id, "maoken");

    const domainMatch = filterFontSites(FONT_SITES, "velvetyne", "");
    assert.equal(domainMatch.length, 1);
    assert.equal(domainMatch[0]?.id, "velvetyne");

    const combined = filterFontSites(FONT_SITES, "velvetyne", "cjk");
    assert.equal(combined.length, 0);
  });
});
