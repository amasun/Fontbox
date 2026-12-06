export type FontSiteCategory = "cjk" | "global" | "foundry" | "coding";

export const FONT_SITE_CATEGORIES: readonly FontSiteCategory[] = [
  "cjk",
  "global",
  "foundry",
  "coding",
];

export interface FontSite {
  id: string;
  name: string;
  enName?: string;
  url: string;
  host: string;
  category: FontSiteCategory;
  monogram: string;
  accent: string;
  desc: {
    zh: string;
    en: string;
  };
  tags: {
    zh: string[];
    en: string[];
  };
}

export const FONT_SITES: readonly FontSite[] = [
  {
    id: "maoken",
    name: "猫啃网",
    enName: "Maoken",
    url: "https://www.maoken.com/",
    host: "maoken.com",
    category: "cjk",
    monogram: "猫",
    accent: "#e06c4b",
    desc: {
      zh: "专注收录免费可商用中文字体，支持按字体风格、字重与授权协议快速检索下载。",
      en: "Curated directory of free-for-commercial-use Chinese and CJK fonts with license notes.",
    },
    tags: {
      zh: ["免费商用", "中文", "聚合导航"],
      en: ["Free Commercial", "Chinese", "Directory"],
    },
  },
  {
    id: "free-font",
    name: "Free Font 免费字体网",
    enName: "Free Font",
    url: "https://wangchujiang.com/free-font/",
    host: "wangchujiang.com/free-font",
    category: "cjk",
    monogram: "FF",
    accent: "#2d8cf0",
    desc: {
      zh: "开源整理的国内外免费商用字体清单，提供在线预览、字重筛选与直接下载链接。",
      en: "Open-source index of free commercial Chinese and Latin fonts with live previews.",
    },
    tags: {
      zh: ["开源清单", "中文/西文", "在线预览"],
      en: ["Open Index", "CJK & Latin", "Preview"],
    },
  },
  {
    id: "chinese-font",
    name: "中文网字计划",
    enName: "Chinese Font",
    url: "https://chinese-font.netlify.app/",
    host: "chinese-font.netlify.app",
    category: "cjk",
    monogram: "中",
    accent: "#149878",
    desc: {
      zh: "面向网页开发的开源中文字体分片与 CDN 托管平台，收录多款优质免费商用中文字库。",
      en: "Open-source Chinese webfont CDN and subsetting platform with curated free CJK fonts.",
    },
    tags: {
      zh: ["WebFont", "开源中文", "CDN 分片"],
      en: ["WebFont", "Open CJK", "CDN"],
    },
  },
  {
    id: "ziyouziti",
    name: "自由字体",
    enName: "ZiYouZiTi",
    url: "https://ziyouziti.com/",
    host: "ziyouziti.com",
    category: "cjk",
    monogram: "自",
    accent: "#8e63ce",
    desc: {
      zh: "免费商用字体分享与检索网站，整理了常见中文、日文及手写风格开源字体资源。",
      en: "Free commercial font archive featuring Chinese, Japanese, and handwriting typefaces.",
    },
    tags: {
      zh: ["免费商用", "CJK", "手写/展示"],
      en: ["Free Commercial", "CJK", "Handwriting"],
    },
  },
  {
    id: "source-han",
    name: "思源字体",
    enName: "Source Han / Adobe Fonts",
    url: "https://github.com/adobe-fonts",
    host: "github.com/adobe-fonts",
    category: "cjk",
    monogram: "思",
    accent: "#d94f3d",
    desc: {
      zh: "Adobe 与 Google 联合开源的思源黑体、思源宋体等高质量泛 CJK 开源字体家族。",
      en: "Adobe's open-source repositories including Source Han Sans, Serif, and Mono.",
    },
    tags: {
      zh: ["OFL-1.1", "思源黑体/宋体", "GitHub"],
      en: ["OFL-1.1", "Source Han", "GitHub"],
    },
  },
  {
    id: "lxgw",
    name: "霞鹜开源字体",
    enName: "LXGW Fonts",
    url: "https://github.com/lxgw",
    host: "github.com/lxgw",
    category: "cjk",
    monogram: "霞",
    accent: "#3b82c4",
    desc: {
      zh: "霞鹜文楷、霞鹜晰黑、仓耳今楷等广受好评的中文开源字体发布主页。",
      en: "Home of LXGW WenKai and related open-source Chinese calligraphy and sans typefaces.",
    },
    tags: {
      zh: ["OFL-1.1", "文楷/楷体", "开源项目"],
      en: ["OFL-1.1", "WenKai", "Open Source"],
    },
  },
  {
    id: "google-fonts",
    name: "Google Fonts",
    enName: "Google Fonts",
    url: "https://fonts.google.com/",
    host: "fonts.google.com",
    category: "global",
    monogram: "GF",
    accent: "#4285f4",
    desc: {
      zh: "全球最大的开源字体目录，支持多语言、可变字体参数调节与成套字族下载。",
      en: "Extensive open-source font catalogue with variable axes testing and multilingual subsets.",
    },
    tags: {
      zh: ["OFL / Apache", "可变字体", "多语言"],
      en: ["OFL / Apache", "Variable", "Multilingual"],
    },
  },
  {
    id: "fontshare",
    name: "Fontshare",
    enName: "Fontshare",
    url: "https://www.fontshare.com/",
    host: "fontshare.com",
    category: "global",
    monogram: "FS",
    accent: "#28996f",
    desc: {
      zh: "Indian Type Foundry 推出的高质量免费商用字体平台，包含 Satoshi、Clash Display 等热门字体。",
      en: "Free-for-commercial-use foundry showcase by ITF featuring Satoshi, Clash Display, and more.",
    },
    tags: {
      zh: ["ITF 出品", "免费商用", "设计感"],
      en: ["ITF", "Free Commercial", "Editorial"],
    },
  },
  {
    id: "fontsource",
    name: "Fontsource",
    enName: "Fontsource",
    url: "https://fontsource.org/",
    host: "fontsource.org",
    category: "global",
    monogram: "F$",
    accent: "#6c63ff",
    desc: {
      zh: "将上千款开源字体打包为自托管包与下载资源，适合网页与桌面端离线引用。",
      en: "Self-hostable open-source font packages with clean previews, weights, and subset downloads.",
    },
    tags: {
      zh: ["开源打包", "自托管", "WebFont"],
      en: ["Open Source", "Self-Hosted", "WebFont"],
    },
  },
  {
    id: "open-foundry",
    name: "Open Foundry",
    enName: "Open Foundry",
    url: "https://open-foundry.com/",
    host: "open-foundry.com",
    category: "global",
    monogram: "OF",
    accent: "#d97724",
    desc: {
      zh: "精选高水准开源拉丁字体展示平台，提供交互式排版试写与直接下载。",
      en: "Curated showcase of high-craft open-source typefaces with interactive specimen previews.",
    },
    tags: {
      zh: ["精选开源", "西文展示", "试写预览"],
      en: ["Curated", "Open Source", "Specimens"],
    },
  },
  {
    id: "font-squirrel",
    name: "Font Squirrel",
    enName: "Font Squirrel",
    url: "https://www.fontsquirrel.com/",
    host: "fontsquirrel.com",
    category: "global",
    monogram: "SQ",
    accent: "#c4514e",
    desc: {
      zh: "老牌免费商用字体聚合站，人工筛选授权清晰的西文字体并提供 Webfont 生成工具。",
      en: "Long-running directory of hand-picked, commercially licensed free fonts and webfont tools.",
    },
    tags: {
      zh: ["免费商用", "老牌站点", "西文字体"],
      en: ["Free Commercial", "Classic", "Latin"],
    },
  },
  {
    id: "league-moveable",
    name: "The League of Moveable Type",
    enName: "The League of Moveable Type",
    url: "https://www.theleagueofmoveabletype.com/",
    host: "theleagueofmoveabletype.com",
    category: "global",
    monogram: "LM",
    accent: "#477890",
    desc: {
      zh: "首个专注开源字体的老牌组织，代表作包括 League Spartan、Raleway 与 Ostrich Sans。",
      en: "Pioneering open-source type collective behind League Spartan, Raleway, and Ostrich Sans.",
    },
    tags: {
      zh: ["开源先驱", "OFL-1.1", "经典字族"],
      en: ["Open Source", "OFL-1.1", "Classics"],
    },
  },
  {
    id: "velvetyne",
    name: "Velvetyne Type Foundry",
    enName: "Velvetyne Type Foundry",
    url: "https://velvetyne.fr/",
    host: "velvetyne.fr",
    category: "foundry",
    monogram: "VT",
    accent: "#b5589e",
    desc: {
      zh: "法国著名开源实验字体铸造厂，作品充满先锋表现力，全部遵循 OFL 开源发布。",
      en: "French libre type foundry publishing expressive experimental typefaces under OFL.",
    },
    tags: {
      zh: ["开源铸字厂", "实验展示", "OFL-1.1"],
      en: ["Libre Foundry", "Experimental", "OFL-1.1"],
    },
  },
  {
    id: "collletttivo",
    name: "Collletttivo",
    enName: "Collletttivo",
    url: "https://www.collletttivo.it/",
    host: "collletttivo.it",
    category: "foundry",
    monogram: "CO",
    accent: "#2e8b57",
    desc: {
      zh: "意大利开源字体设计团体，提供多款造型鲜明、免费开源的无衬线与标题字体。",
      en: "Italian open-source type collective offering distinctive display and sans typefaces.",
    },
    tags: {
      zh: ["开源铸字厂", "标题字体", "免费下载"],
      en: ["Open Foundry", "Display", "Free"],
    },
  },
  {
    id: "uncut",
    name: "Uncut",
    enName: "Uncut",
    url: "https://uncut.wtf/",
    host: "uncut.wtf",
    category: "foundry",
    monogram: "UC",
    accent: "#4a6fa5",
    desc: {
      zh: "面向设计师整理的当代风格免费开源字体目录，涵盖 grotesk、serif 与等宽字体。",
      en: "Contemporary open-source typeface catalogue featuring grotesks, serifs, and monospaced cuts.",
    },
    tags: {
      zh: ["当代设计", "开源目录", "OFL"],
      en: ["Contemporary", "Open Source", "OFL"],
    },
  },
  {
    id: "omnibus-type",
    name: "Omnibus-Type",
    enName: "Omnibus-Type",
    url: "https://www.omnibus-type.com/",
    host: "omnibus-type.com",
    category: "foundry",
    monogram: "OT",
    accent: "#c26d27",
    desc: {
      zh: "专注于高质量开源正文字体与可变字体的铸字厂，代表作包括 Archivo、Chivo 等。",
      en: "Foundry dedicated to libre editorial and UI typefaces such as Archivo and Chivo.",
    },
    tags: {
      zh: ["正文排版", "OFL-1.1", "可变字体"],
      en: ["Editorial", "OFL-1.1", "Variable"],
    },
  },
  {
    id: "nerd-fonts",
    name: "Nerd Fonts",
    enName: "Nerd Fonts",
    url: "https://www.nerdfonts.com/",
    host: "nerdfonts.com",
    category: "coding",
    monogram: "NF",
    accent: "#2d9cdb",
    desc: {
      zh: "为流行编程等宽字体注入 Powerline、Devicons、Font Awesome 等数千个终端图标字形。",
      en: "Icon-patched developer fonts bundling Powerline, Devicons, and glyph sets for terminals.",
    },
    tags: {
      zh: ["编程字体", "终端图标", "MIT / OFL"],
      en: ["Coding", "Icon Patch", "MIT / OFL"],
    },
  },
  {
    id: "programming-fonts",
    name: "Programming Fonts",
    enName: "Programming Fonts",
    url: "https://www.programmingfonts.org/",
    host: "programmingfonts.org",
    category: "coding",
    monogram: "PF",
    accent: "#607d8b",
    desc: {
      zh: "在线对比测试数十款开源编程字体，支持自定义代码主题、连字（Ligatures）与字号对比。",
      en: "Interactive playground for comparing open-source coding fonts, ligatures, and code themes.",
    },
    tags: {
      zh: ["编程对比", "连字测试", "开源等宽"],
      en: ["Code Test", "Ligatures", "Monospace"],
    },
  },
];

export function filterFontSites(
  sites: readonly FontSite[],
  query: string,
  category: "" | FontSiteCategory,
): FontSite[] {
  const q = query.trim().toLowerCase();
  return sites.filter((site) => {
    if (category && site.category !== category) return false;
    if (!q) return true;
    const haystacks = [
      site.name,
      site.enName ?? "",
      site.host,
      site.url,
      site.desc.zh,
      site.desc.en,
      ...site.tags.zh,
      ...site.tags.en,
    ];
    return haystacks.some((item) => item.toLowerCase().includes(q));
  });
}
