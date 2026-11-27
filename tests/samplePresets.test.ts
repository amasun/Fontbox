import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_PRESETS, autoSampleForScripts, getSamplePresetGroups } from "../src/lib/samplePresets.ts";
import { previewText } from "../src/lib/familyState.ts";

const ALL_CODES = ["en", "de", "es", "fr", "hu", "pt-BR", "ru", "ja", "zh-CN", "zh-TW"] as const;

test("every supported locale has at least 3 culturally tailored presets", () => {
  for (const code of ALL_CODES) {
    const list = SAMPLE_PRESETS[code];
    assert.ok(Array.isArray(list), `missing presets for ${code}`);
    assert.ok(list.length >= 3, `${code} should have at least 3 presets`);
  }
});

test("getSamplePresetGroups separates current locale and other languages", () => {
  const groups = getSamplePresetGroups("zh-CN");
  assert.equal(groups.current, SAMPLE_PRESETS["zh-CN"]);
  assert.equal(groups.others.length, ALL_CODES.length - 1);
  assert.equal(
    groups.others.some((o) => o.code === "zh-CN"),
    false,
  );
  assert.ok(groups.others.some((o) => o.code === "ja" && o.label === "日本語"));
});

test("autoSampleForScripts selects language-appropriate sample text", () => {
  assert.equal(autoSampleForScripts(["cjk", "latin"], "zh-CN", "PingFang SC"), SAMPLE_PRESETS["zh-CN"][0]);
  assert.equal(autoSampleForScripts(["cjk", "latin"], "zh-TW", "PingFang"), SAMPLE_PRESETS["zh-TW"][0]);
  assert.equal(autoSampleForScripts(["cjk", "zh-hant", "latin"], "zh-CN", "CustomTrad"), SAMPLE_PRESETS["zh-TW"][0]);
  assert.equal(autoSampleForScripts(["cjk", "zh-hans", "latin"], "zh-TW", "CustomSimp"), SAMPLE_PRESETS["zh-CN"][0]);
  assert.equal(
    autoSampleForScripts(["cjk", "zh-hans", "zh-hant", "latin"], "zh-CN", "PingFang TC"),
    SAMPLE_PRESETS["zh-TW"][0],
  );
  assert.equal(
    autoSampleForScripts(["cjk", "zh-hans", "zh-hant", "latin"], "zh-CN", "BiauKai"),
    SAMPLE_PRESETS["zh-TW"][0],
  );
  assert.equal(
    autoSampleForScripts(["cjk", "japanese", "latin"], "zh-CN", "Hiragino Sans"),
    SAMPLE_PRESETS.ja[0],
  );
  assert.equal(
    autoSampleForScripts(["cjk", "korean", "latin"], "zh-CN", "Apple SD Gothic Neo"),
    "다람쥐 헌 쳇바퀴에 타고파 — 0123456789",
  );
  assert.equal(autoSampleForScripts(["japanese", "latin"], "zh-CN", "Hiragino"), SAMPLE_PRESETS.ja[0]);
  assert.equal(autoSampleForScripts(["cjk", "zh-hans", "zh-hant", "japanese", "latin"], "ja", "Noto"), SAMPLE_PRESETS.ja[0]);
  assert.equal(autoSampleForScripts(["cjk", "zh-hans", "zh-hant", "japanese", "latin"], "zh-CN", "Noto"), SAMPLE_PRESETS["zh-CN"][0]);
  assert.equal(autoSampleForScripts(["latin"], "zh-CN", "Inter"), SAMPLE_PRESETS.en[0]);
  assert.equal(autoSampleForScripts(["latin"], "de", "Inter"), SAMPLE_PRESETS.de[0]);
  assert.equal(autoSampleForScripts(["cyrillic", "latin"], "zh-CN", "PT Sans"), SAMPLE_PRESETS.ru[0]);
  assert.ok(autoSampleForScripts(["korean", "latin"], "zh-CN", "Nanum").includes("다람쥐"));
  assert.ok(autoSampleForScripts(["arabic"], "zh-CN", "Geeza").includes("أبجد"));
  assert.equal(autoSampleForScripts([], "zh-CN", "Wingdings"), "Wingdings");
});

test("previewText uses autoSampleForScripts when sample is empty and respects custom sample", () => {
  assert.equal(previewText("", "Inter", false, ["latin"], "zh-CN"), SAMPLE_PRESETS.en[0]);
  assert.equal(previewText("", "PingFang", false, ["cjk", "latin"], "zh-CN"), SAMPLE_PRESETS["zh-CN"][0]);
  assert.equal(previewText("Custom", "Inter", false, ["latin"], "zh-CN"), "Custom");
});
