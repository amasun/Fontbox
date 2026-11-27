import type { LocaleCode } from "./i18n.ts";

const LOCALE_LABELS: readonly { code: LocaleCode; name: string }[] = [
  { code: "en", name: "English" },
  { code: "de", name: "Deutsch" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
  { code: "hu", name: "Magyar" },
  { code: "pt-BR", name: "Português (Brasil)" },
  { code: "ru", name: "Русский" },
  { code: "ja", name: "日本語" },
  { code: "zh-CN", name: "简体中文" },
  { code: "zh-TW", name: "繁體中文" },
];

export const SAMPLE_PRESETS: Record<LocaleCode, readonly string[]> = {
  "zh-CN": [
    "松风拂砚墨生香，竹影摇窗字入行",
    "云开远岫千峰翠，月落寒潭一镜明",
    "青山不老云常驻，流水无声墨自清",
    "字里行间见风骨，0123456789 AaBbCc",
  ],
  "zh-TW": [
    "松風拂硯墨生香，竹影搖窗字入行",
    "雲開遠岫千峰翠，月落寒潭一鏡明",
    "筆落驚風雨，詩成泣鬼神。0123456789",
  ],
  ja: [
    "いろはにほへと ちりぬるを わかよたれそ つねならむ",
    "花は桜木、人は武士。春風そよぐ古都の朝",
    "月が綺麗ですね — 0123456789 AaBb",
  ],
  en: [
    "The quick brown fox jumps over the lazy dog",
    "Sphinx of black quartz, judge my vow",
    "Pack my box with five dozen liquor jugs — 0123456789",
  ],
  de: [
    "Franz jagt im komplett verwahrlosten Taxi quer durch Bayern",
    "Zwölf Boxkämpfer jagen Viktor quer über den großen Sylter Deich",
    "Übung macht den Meister — ÄÖÜ äöüß 0123456789",
  ],
  es: [
    "El veloz murciélago hindú comía feliz cardillo y kiwi",
    "En un lugar de la Mancha, de cuyo nombre no quiero acordarme",
    "Benjamín pidió una bebida de kiwi y fresa — 0123456789",
  ],
  fr: [
    "Portez ce vieux whisky au juge blond qui fume",
    "Voix ambiguë d’un cœur qui, au zéphyr, préfère les jattes de kiwis",
    "L’art de la typographie révèle l’âme des mots — 0123456789",
  ],
  hu: [
    "Árvíztűrő tükörfúrógép",
    "Öt szép szűzlány őrült írót nyúz",
    "A betűk ritmusa adja a szöveg lelkét — 0123456789",
  ],
  "pt-BR": [
    "Um pequeno jabuti xereta viu dez cegonhas felizes",
    "À noite, vovô Kowalsky vê o ímã cair no pé do pinguim queixoso",
    "Saudade é a poesia que o tempo escreve — 0123456789",
  ],
  ru: [
    "Съешь же ещё этих мягких французских булок, да выпей чаю",
    "Широкая электрификация южных губерний даст мощный толчок сельскому хозяйству",
    "Красота спасёт мир — 0123456789",
  ],
};

export interface OtherLocalePreset {
  code: LocaleCode;
  label: string;
  text: string;
}

export function getSamplePresetGroups(locale: LocaleCode): {
  current: readonly string[];
  others: OtherLocalePreset[];
} {
  const current = SAMPLE_PRESETS[locale] ?? SAMPLE_PRESETS.en;
  const others = LOCALE_LABELS.filter((l) => l.code !== locale).map((l) => ({
    code: l.code,
    label: l.name,
    text: SAMPLE_PRESETS[l.code][0],
  }));
  return { current, others };
}

const SCRIPT_SAMPLES: Record<string, string> = {
  korean: "다람쥐 헌 쳇바퀴에 타고파 — 0123456789",
  arabic: "أبجد هوز حطي كلمن — صِف خَلقَ خَودٍ كَمِثلِ الشَمسِ",
  hebrew: "דג סקרן שט בים מאוכזב ולפתע מצא חברה",
  thai: "เป็นมนุษย์สุดประเสริฐเลิศคุณค่า — ๐๑๒๓๔๕๖๗๘๙",
  devanagari: "अक्षर कला में सौंदर्य और लय का संगम — ०१२३४५६७८९",
  greek: "Ξεσκεπάζω την ψυχοφθόρα βδελυγμία — 0123456789",
  vietnamese: "Tiếng Việt giàu đẹp, nét chữ thanh tao — 0123456789",
};

const LATIN_LOCALES: ReadonlySet<LocaleCode> = new Set([
  "en",
  "de",
  "es",
  "fr",
  "hu",
  "pt-BR",
]);

const TC_NAME_RE =
  /\b(TC|HK|TW|Hant|Traditional)\b|繁|正黑|細明|標楷|宋體|明體|黑體-繁|蘋方-繁|BiauKai|PMingLiU|MingLiU|DFKai/i;
const SC_NAME_RE =
  /\b(SC|CN|GB|Hans|Simplified)\b|简|簡|苹方-简|黑体-简|宋体-简|楷体-简|微软雅黑|SimSun|SimHei|FangSong|KaiTi/i;
const JP_NAME_RE =
  /\b(JP|JIS|Kana|Mincho|Gothic|Maru)\b|Hiragino\s+(Sans|Mincho|Kaku|Maru)(?!.*GB)|YuGothic|YuMincho|Meiryo|Tsukushi|Toppan|Klee|Osaka|明朝|ゴシック/i;
const KR_NAME_RE =
  /\b(KR|Hangul|Batang|Dotum|Gulim|Gungsuh|Nanum|Malgun|Pretendard)\b|Apple SD Gothic/i;

export function autoSampleForScripts(
  scripts: readonly string[],
  locale: LocaleCode,
  fallback: string,
): string {
  const has = (s: string) => scripts.includes(s);
  const hasZhHans = has("zh-hans");
  const hasZhHant = has("zh-hant");
  const hasCjk = has("cjk") || hasZhHans || hasZhHant;
  const hasJp = has("japanese");
  const hasKr = has("korean");

  // Exclusive cmap detection first
  if (hasZhHant && !hasZhHans) {
    return SAMPLE_PRESETS["zh-TW"][0];
  }
  if (hasZhHans && !hasZhHant && !hasJp) {
    return SAMPLE_PRESETS["zh-CN"][0];
  }
  if (hasJp && !hasCjk) {
    return SAMPLE_PRESETS.ja[0];
  }
  if (hasKr && !hasCjk) {
    return SCRIPT_SAMPLES.korean;
  }

  // Pan-CJK / mixed CJK disambiguation
  if (hasCjk) {
    if (TC_NAME_RE.test(fallback)) return SAMPLE_PRESETS["zh-TW"][0];
    if (SC_NAME_RE.test(fallback)) return SAMPLE_PRESETS["zh-CN"][0];
    if (KR_NAME_RE.test(fallback)) return SCRIPT_SAMPLES.korean;
    if (JP_NAME_RE.test(fallback)) return SAMPLE_PRESETS.ja[0];
    if (hasJp && !hasZhHans) return SAMPLE_PRESETS.ja[0];
    if (locale === "ja" && hasJp) return SAMPLE_PRESETS.ja[0];
    if (locale === "zh-TW" && (!hasZhHans || hasZhHant)) return SAMPLE_PRESETS["zh-TW"][0];
    return SAMPLE_PRESETS["zh-CN"][0];
  }

  if (has("arabic")) return SCRIPT_SAMPLES.arabic;
  if (has("hebrew")) return SCRIPT_SAMPLES.hebrew;
  if (has("thai")) return SCRIPT_SAMPLES.thai;
  if (has("devanagari")) return SCRIPT_SAMPLES.devanagari;
  if (has("cyrillic")) return SAMPLE_PRESETS.ru[0];
  if (has("greek")) return SCRIPT_SAMPLES.greek;
  if (has("vietnamese")) return SCRIPT_SAMPLES.vietnamese;
  if (has("latin")) {
    return LATIN_LOCALES.has(locale) ? SAMPLE_PRESETS[locale][0] : SAMPLE_PRESETS.en[0];
  }
  return fallback;
}
