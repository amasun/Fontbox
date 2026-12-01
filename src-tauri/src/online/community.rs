use super::{
    github::encode_segment, now_secs, online_dir, staging_dir, DownloadProgress, DownloadResult,
    CACHE_MAX_AGE_SECS,
};
use crate::net;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::time::Duration;

const FREEFONT_DATA_URL: &str =
    "https://raw.githubusercontent.com/jaywcjlove/free-font/main/scripts/data.json";
const FREEFONT_RAW_BASE: &str =
    "https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs";
const CHINESE_FONT_INDEX_URL: &str =
    "https://raw.githubusercontent.com/KonghaYao/chinese-free-web-font-storage/master/index.json";
const CHINESE_FONT_NPM_BASE: &str = "https://cdn.jsdelivr.net/npm/@chinese-fonts";
const CHINESE_FONT_GH_PREFIX: &str =
    "https://cdn.jsdelivr.net/gh/KonghaYao/chinese-free-web-font-storage@master/packages/";
const CHINESE_FONT_NETLIFY_BASE: &str = "https://chinese-fonts-cdn.netlify.app/packages";
const FONTSHARE_LIST_URL: &str = "https://api.fontshare.com/v2/fonts?limit=100";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardPreviewSlice {
    pub path: String,
    pub unicode_range: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommunityFamily {
    pub id: String,
    pub family: String,
    pub source: String,
    pub source_label: String,
    pub category: String,
    pub category_label: String,
    pub license: String,
    pub home_url: String,
    pub download_url: String,
    pub preview_url: Option<String>,
    pub preview_css_url: Option<String>,
    pub size_bytes: u64,
    pub styles_count: usize,
    pub family_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommunityCatalogue {
    pub fetched_at: u64,
    pub families: Vec<CommunityFamily>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommunityCatalogueResponse {
    pub fetched_at: u64,
    pub from_cache: bool,
    pub families: Vec<CommunityFamily>,
}

#[derive(Deserialize)]
struct FreeFontEntry {
    #[serde(default)]
    name: String,
    #[serde(default)]
    path: String,
    #[serde(default)]
    home: String,
    #[serde(default)]
    license: String,
    #[serde(default, rename = "type")]
    kind: String,
    #[serde(default)]
    byte: u64,
    #[serde(default, rename = "familyName")]
    family_name: String,
}

#[derive(Deserialize)]
struct ChineseFontEntry {
    #[serde(default)]
    name: String,
    #[serde(default, rename = "remotePath")]
    remote_path: Vec<ChineseFontRemote>,
}

#[derive(Deserialize)]
struct ChineseFontRemote {
    #[serde(default)]
    path: String,
}

#[derive(Deserialize)]
struct FontshareListResponse {
    #[serde(default)]
    fonts: Vec<FontshareEntry>,
}

#[derive(Deserialize)]
struct FontshareEntry {
    #[serde(default)]
    slug: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    category: String,
    #[serde(default)]
    styles: Vec<FontshareStyle>,
}

#[derive(Deserialize)]
struct FontshareStyle {
    #[serde(default)]
    file: String,
    #[serde(default)]
    default: bool,
}

fn cache_path() -> PathBuf {
    online_dir().join("community-catalogue.json")
}

fn read_cache() -> Option<CommunityCatalogue> {
    let bytes = fs::read(cache_path()).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn write_cache(cat: &CommunityCatalogue) -> Result<(), String> {
    fs::create_dir_all(online_dir()).map_err(|e| e.to_string())?;
    let tmp = cache_path().with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec(cat).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(&tmp, cache_path()).map_err(|e| e.to_string())
}

fn cache_is_fresh(cat: &CommunityCatalogue) -> bool {
    now_secs().saturating_sub(cat.fetched_at) < CACHE_MAX_AGE_SECS
}

fn compact_key(s: &str) -> String {
    s.chars()
        .filter(|c| !c.is_whitespace() && *c != '-' && *c != '_')
        .flat_map(|c| c.to_lowercase())
        .collect()
}

fn encode_rel_path(rel: &str) -> String {
    rel.trim_start_matches('/')
        .split('/')
        .filter(|s| !s.is_empty())
        .map(encode_segment)
        .collect::<Vec<_>>()
        .join("/")
}

fn normalize_freefont_category(raw: &str) -> (&'static str, String) {
    let lower = raw.to_lowercase();
    if raw.contains("黑体") || lower.contains("sans") || raw.contains("无衬线") {
        ("sans", raw.to_owned())
    } else if raw.contains("宋体") || raw.contains("明朝") || lower.contains("serif") || raw.contains("衬线") {
        ("serif", raw.to_owned())
    } else if raw.contains("楷体") || raw.contains("仿宋") {
        ("kai", raw.to_owned())
    } else if raw.contains("手写") || raw.contains("毛笔") || raw.contains("书法") || lower.contains("handwriting") {
        ("handwriting", raw.to_owned())
    } else if raw.contains("等宽") || lower.contains("mono") {
        ("mono", raw.to_owned())
    } else if raw.contains("艺术") || raw.contains("像素") || raw.contains("展示") || lower.contains("display") {
        ("display", raw.to_owned())
    } else {
        ("other", if raw.is_empty() { "Other".to_owned() } else { raw.to_owned() })
    }
}

fn normalize_fontshare_category(raw: &str) -> (&'static str, String) {
    match raw.to_lowercase().as_str() {
        "sans" | "sans-serif" => ("sans", "Sans Serif".to_owned()),
        "serif" | "slab" => ("serif", raw.to_owned()),
        "handwriting" | "script" => ("handwriting", raw.to_owned()),
        "monospace" | "mono" => ("mono", "Monospace".to_owned()),
        "display" => ("display", "Display".to_owned()),
        _ => ("other", if raw.is_empty() { "Other".to_owned() } else { raw.to_owned() }),
    }
}

fn safe_stage_dir(id: &str) -> PathBuf {
    let safe: String = id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .collect();
    staging_dir().join(format!("community-{safe}"))
}

fn find_family(id: &str) -> Result<CommunityFamily, String> {
    let cat = read_cache().ok_or_else(|| "community catalogue cache is empty".to_string())?;
    cat.families
        .into_iter()
        .find(|f| f.id == id)
        .ok_or_else(|| format!("community family '{id}' not found"))
}

pub async fn catalogue(
    client: &reqwest::Client,
    force: bool,
) -> Result<CommunityCatalogueResponse, String> {
    if !force {
        if let Some(cached) = read_cache() {
            if cache_is_fresh(&cached) && !cached.families.is_empty() {
                return Ok(CommunityCatalogueResponse {
                    fetched_at: cached.fetched_at,
                    from_cache: true,
                    families: cached.families,
                });
            }
        }
    }

    let ff_res = net::get_text(client, FREEFONT_DATA_URL).await;
    let cf_res = net::get_text(client, CHINESE_FONT_INDEX_URL).await;
    let fs_res = net::get_text(client, FONTSHARE_LIST_URL).await;

    let mut chinese_preview_map: HashMap<String, String> = HashMap::new();
    if let Ok(cf_json) = cf_res {
        if let Ok(map) = serde_json::from_str::<HashMap<String, ChineseFontEntry>>(&cf_json) {
            for (_slug, entry) in map {
                if let Some(first) = entry.remote_path.first() {
                    if !first.path.is_empty() {
                        let css_url = build_chinese_css_url(&first.path);
                        let key = compact_key(&entry.name);
                        if !key.is_empty() {
                            chinese_preview_map.entry(key).or_insert(css_url);
                        }
                    }
                }
            }
        }
    }

    let mut out: Vec<CommunityFamily> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    if let Ok(ff_json) = ff_res {
        if let Ok(entries) = serde_json::from_str::<Vec<FreeFontEntry>>(&ff_json) {
            for (idx, item) in entries.into_iter().enumerate() {
                let lower_path = item.path.to_lowercase();
                if !lower_path.ends_with(".ttf") && !lower_path.ends_with(".otf") {
                    continue;
                }
                let display_name = if item.name.trim().is_empty() {
                    item.family_name.trim().to_owned()
                } else {
                    item.name.trim().to_owned()
                };
                if display_name.is_empty() {
                    continue;
                }
                let key = compact_key(&display_name);
                let alt_key = compact_key(&item.family_name);
                if key.is_empty() || !seen.insert(key.clone()) {
                    continue;
                }
                let (category, category_label) = normalize_freefont_category(&item.kind);
                let preview_css_url = chinese_preview_map
                    .get(&key)
                    .or_else(|| chinese_preview_map.get(&alt_key))
                    .cloned();
                let download_url = format!("{FREEFONT_RAW_BASE}/{}", encode_rel_path(&item.path));
                out.push(CommunityFamily {
                    id: format!("freefont:{idx}"),
                    family: display_name,
                    source: "freefont".to_owned(),
                    source_label: "Free Font".to_owned(),
                    category: category.to_owned(),
                    category_label,
                    license: if item.license.trim().is_empty() {
                        "Free".to_owned()
                    } else {
                        item.license.trim().to_owned()
                    },
                    home_url: item.home,
                    download_url,
                    preview_url: None,
                    preview_css_url,
                    size_bytes: item.byte,
                    styles_count: 1,
                    family_key: key,
                });
            }
        }
    }

    if let Ok(fs_json) = fs_res {
        if let Ok(parsed) = serde_json::from_str::<FontshareListResponse>(&fs_json) {
            for item in parsed.fonts {
                if item.slug.is_empty() || item.name.trim().is_empty() {
                    continue;
                }
                let key = compact_key(&item.name);
                if key.is_empty() || !seen.insert(key.clone()) {
                    continue;
                }
                let (category, category_label) = normalize_fontshare_category(&item.category);
                let preview_file = item
                    .styles
                    .iter()
                    .find(|s| s.default)
                    .or_else(|| item.styles.first())
                    .map(|s| s.file.trim())
                    .filter(|f| !f.is_empty())
                    .map(|f| {
                        let base = if f.starts_with("//") {
                            format!("https:{f}")
                        } else if f.starts_with("http") {
                            f.to_owned()
                        } else {
                            format!("https://{f}")
                        };
                        if base.ends_with(".woff2") {
                            base
                        } else {
                            format!("{base}.woff2")
                        }
                    });

                out.push(CommunityFamily {
                    id: format!("fontshare:{}", item.slug),
                    family: item.name.trim().to_owned(),
                    source: "fontshare".to_owned(),
                    source_label: "Fontshare".to_owned(),
                    category: category.to_owned(),
                    category_label,
                    license: "ITF Free Font".to_owned(),
                    home_url: format!("https://www.fontshare.com/fonts/{}", item.slug),
                    download_url: format!(
                        "https://api.fontshare.com/v2/fonts/download/{}/zip",
                        item.slug
                    ),
                    preview_url: preview_file,
                    preview_css_url: None,
                    size_bytes: 0,
                    styles_count: item.styles.len().max(1),
                    family_key: key,
                });
            }
        }
    }

    if out.is_empty() {
        return Err("all community font sources failed or returned empty".to_string());
    }

    out.sort_by(|a, b| a.family.to_lowercase().cmp(&b.family.to_lowercase()));
    let cat = CommunityCatalogue {
        fetched_at: now_secs(),
        families: out.clone(),
    };
    let _ = write_cache(&cat);

    Ok(CommunityCatalogueResponse {
        fetched_at: cat.fetched_at,
        from_cache: false,
        families: out,
    })
}

pub async fn preview(client: &reqwest::Client, id: &str) -> Result<String, String> {
    let fam = find_family(id)?;
    let dir = safe_stage_dir(id).join("preview");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    if fam.source == "fontshare" {
        let url = fam
            .preview_url
            .ok_or_else(|| "this family has no preview file".to_string())?;
        let target = dir.join("preview.woff2");
        if target.exists() {
            return Ok(target.to_string_lossy().into_owned());
        }
        let res = net::get_following(client, &url, Some(Duration::from_secs(20))).await?;
        let bytes = res.bytes().await.map_err(|e| e.to_string())?;
        fs::write(&target, &bytes).map_err(|e| e.to_string())?;
        return Ok(target.to_string_lossy().into_owned());
    }

    let filename = fam
        .download_url
        .rsplit('/')
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or("font.ttf");
    let decoded = filename.replace("%20", " ");
    let target = dir.join(decoded);
    if target.exists() {
        return Ok(target.to_string_lossy().into_owned());
    }
    let res = net::get_following(client, &fam.download_url, Some(Duration::from_secs(60))).await?;
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    fs::write(&target, &bytes).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

pub async fn card_preview(client: &reqwest::Client, id: &str) -> Result<Vec<u8>, String> {
    let fam = find_family(id)?;
    if fam.source != "fontshare" {
        return Err("card preview is only available for fontshare".to_string());
    }
    let url = fam
        .preview_url
        .ok_or_else(|| "this family has no preview file".to_string())?;
    let dir = safe_stage_dir(id).join("preview");
    let target = dir.join("preview.woff2");
    if let Ok(bytes) = fs::read(&target) {
        if bytes.len() >= 16 {
            return Ok(bytes);
        }
    }
    let res = net::get_following(client, &url, Some(Duration::from_secs(20))).await?;
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    if bytes.len() < 16 {
        return Err("preview file was empty".to_string());
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let _ = fs::write(&target, &bytes);
    Ok(bytes.to_vec())
}

fn build_chinese_css_url(rel_path: &str) -> String {
    let trimmed = rel_path.trim_start_matches('/');
    let encoded = encode_rel_path(trimmed);
    if let Some(rest) = encoded.strip_prefix("packages/") {
        format!("{CHINESE_FONT_NPM_BASE}/{rest}")
    } else {
        format!("{CHINESE_FONT_NPM_BASE}/{encoded}")
    }
}

fn normalize_chinese_css_url(url: &str) -> String {
    if let Some(rest) = url.strip_prefix(CHINESE_FONT_GH_PREFIX) {
        format!("{CHINESE_FONT_NPM_BASE}/{rest}")
    } else {
        url.to_owned()
    }
}

fn fallback_chinese_css_url(url: &str) -> Option<String> {
    let norm = normalize_chinese_css_url(url);
    norm.strip_prefix(CHINESE_FONT_NPM_BASE)
        .map(|rest| format!("{CHINESE_FONT_NETLIFY_BASE}{rest}"))
}

fn parse_css_slices(css: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut rest = css;
    while let Some(idx) = rest.find("@font-face") {
        let after = &rest[idx..];
        let Some(open) = after.find('{') else { break };
        let Some(close) = after[open..].find('}') else { break };
        let block = &after[open + 1..open + close];
        rest = &after[open + close + 1..];

        let mut file_url: Option<String> = None;
        let mut search = block;
        while let Some(u_idx) = search.find("url(") {
            let u_after = &search[u_idx + 4..];
            let Some(u_end) = u_after.find(')') else { break };
            let raw = u_after[..u_end].trim().trim_matches('"').trim_matches('\'');
            let clean = raw.split('?').next().unwrap_or(raw).trim_start_matches("./");
            if clean.ends_with(".woff2") {
                file_url = Some(clean.to_owned());
                break;
            }
            search = &u_after[u_end + 1..];
        }

        let range = block
            .split(';')
            .find_map(|decl| {
                let (k, v) = decl.split_once(':')?;
                if k.trim().eq_ignore_ascii_case("unicode-range") {
                    Some(v.trim().to_owned())
                } else {
                    None
                }
            });

        if let (Some(f), Some(r)) = (file_url, range) {
            out.push((f, r));
        }
    }
    out
}

fn parse_unicode_range(spec: &str) -> Vec<(u32, u32)> {
    let mut ranges = Vec::new();
    for token in spec.split(',') {
        let t = token.trim();
        let hex = t
            .strip_prefix("U+")
            .or_else(|| t.strip_prefix("u+"))
            .unwrap_or(t);
        if hex.is_empty() {
            continue;
        }
        if let Some((a, b)) = hex.split_once('-') {
            if let (Ok(start), Ok(end)) = (u32::from_str_radix(a.trim(), 16), u32::from_str_radix(b.trim(), 16)) {
                if start <= end {
                    ranges.push((start, end));
                }
            }
        } else if hex.contains('?') {
            let low = hex.replace('?', "0");
            let high = hex.replace('?', "F");
            if let (Ok(start), Ok(end)) = (u32::from_str_radix(&low, 16), u32::from_str_radix(&high, 16)) {
                ranges.push((start, end));
            }
        } else if let Ok(cp) = u32::from_str_radix(hex, 16) {
            ranges.push((cp, cp));
        }
    }
    ranges
}

fn ranges_match_any(ranges: &[(u32, u32)], codepoints: &[u32]) -> bool {
    codepoints
        .iter()
        .any(|cp| ranges.iter().any(|&(a, b)| *cp >= a && *cp <= b))
}

pub async fn card_preview_slices(
    client: &reqwest::Client,
    id: &str,
    text: &str,
) -> Result<Vec<CardPreviewSlice>, String> {
    let fam = find_family(id)?;
    let raw_css_url = fam
        .preview_css_url
        .ok_or_else(|| "this family has no webfont preview".to_string())?;
    let primary_css_url = normalize_chinese_css_url(&raw_css_url);

    let dir = safe_stage_dir(id).join("preview");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let css_path = dir.join("result.css");

    let (css, active_css_url) = if let Ok(cached) = fs::read_to_string(&css_path) {
        if cached.contains("@font-face") {
            (cached, primary_css_url.clone())
        } else {
            fetch_chinese_css(client, &primary_css_url, &css_path).await?
        }
    } else {
        fetch_chinese_css(client, &primary_css_url, &css_path).await?
    };

    let base_url = active_css_url
        .rsplit_once('/')
        .map(|(b, _)| format!("{b}/"))
        .ok_or_else(|| "invalid css url".to_string())?;

    let effective = if text.trim().is_empty() {
        fam.family.as_str()
    } else {
        text
    };
    let mut codepoints: Vec<u32> = effective
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| c as u32)
        .collect();
    codepoints.sort_unstable();
    codepoints.dedup();
    if codepoints.is_empty() {
        return Err("no preview characters".to_string());
    }

    let slices = parse_css_slices(&css);
    let mut matched = Vec::new();
    for (rel_file, range_str) in slices {
        let ranges = parse_unicode_range(&range_str);
        if !ranges_match_any(&ranges, &codepoints) {
            continue;
        }
        let Some(fname) = Path::new(&rel_file).file_name().and_then(|s| s.to_str()) else {
            continue;
        };
        if !fname.ends_with(".woff2") {
            continue;
        }
        let slice_path = dir.join(fname);
        if !fs::metadata(&slice_path).is_ok_and(|m| m.len() >= 16) {
            let slice_url = format!("{base_url}{}", encode_segment(fname));
            let res = match net::get_following(client, &slice_url, Some(Duration::from_secs(20))).await {
                Ok(r) => r,
                Err(e) => {
                    if let Some(fb) = fallback_chinese_css_url(&active_css_url)
                        .and_then(|u| u.rsplit_once('/').map(|(b, _)| format!("{b}/{}", encode_segment(fname))))
                    {
                        net::get_following(client, &fb, Some(Duration::from_secs(20))).await?
                    } else {
                        return Err(e);
                    }
                }
            };
            let bytes = res.bytes().await.map_err(|e| e.to_string())?;
            if bytes.len() < 16 {
                continue;
            }
            fs::write(&slice_path, &bytes).map_err(|e| e.to_string())?;
        }
        matched.push(CardPreviewSlice {
            path: slice_path.to_string_lossy().into_owned(),
            unicode_range: range_str,
        });
        if matched.len() >= 8 {
            break;
        }
    }

    if matched.is_empty() {
        return Err("no matching webfont slices for preview text".to_string());
    }
    Ok(matched)
}

async fn fetch_chinese_css(
    client: &reqwest::Client,
    primary_url: &str,
    css_path: &Path,
) -> Result<(String, String), String> {
    match net::get_following(client, primary_url, Some(Duration::from_secs(20))).await {
        Ok(res) => {
            let text = res.text().await.map_err(|e| e.to_string())?;
            if text.contains("@font-face") {
                let _ = fs::write(css_path, &text);
                return Ok((text, primary_url.to_owned()));
            }
        }
        Err(_) => {}
    }
    if let Some(fb) = fallback_chinese_css_url(primary_url) {
        let res = net::get_following(client, &fb, Some(Duration::from_secs(20))).await?;
        let text = res.text().await.map_err(|e| e.to_string())?;
        if text.contains("@font-face") {
            let _ = fs::write(css_path, &text);
            return Ok((text, fb));
        }
    }
    Err("couldn't fetch chinese webfont result.css".to_string())
}

pub async fn download(
    report: &(impl Fn(DownloadProgress) + Send + Sync),
    client: &reqwest::Client,
    id: &str,
) -> Result<DownloadResult, String> {
    let fam = find_family(id)?;
    let stage = safe_stage_dir(id);

    if fam.source == "freefont" {
        report(DownloadProgress {
            id: id.to_owned(),
            done: 0,
            total: 1,
            file: fam.family.clone(),
            bytes: false,
        });
        let preview_path = preview(client, id).await?;
        report(DownloadProgress {
            id: id.to_owned(),
            done: 1,
            total: 1,
            file: fam.family.clone(),
            bytes: false,
        });
        return Ok(DownloadResult {
            family: fam.family.clone(),
            families: vec![fam.family],
            paths: vec![preview_path],
            license_path: String::new(),
        });
    }

    report(DownloadProgress {
        id: id.to_owned(),
        done: 0,
        total: 1,
        file: format!("{}.zip", fam.family),
        bytes: false,
    });
    let res = net::get_following(client, &fam.download_url, Some(Duration::from_secs(90))).await?;
    let zip_bytes = res.bytes().await.map_err(|e| e.to_string())?;

    let files_dir = stage.join("files");
    fs::create_dir_all(&files_dir).map_err(|e| e.to_string())?;

    let mut archive = zip::ZipArchive::new(Cursor::new(zip_bytes)).map_err(|e| e.to_string())?;
    let mut extracted: Vec<String> = Vec::new();
    let mut seen_names: HashSet<String> = HashSet::new();

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        if entry.is_dir() {
            continue;
        }
        let name = entry.name().to_owned();
        if name.starts_with("__MACOSX") {
            continue;
        }
        let lower = name.to_lowercase();
        if !lower.ends_with(".otf") && !lower.ends_with(".ttf") {
            continue;
        }
        let base = Path::new(&name)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("font.ttf")
            .to_owned();
        if !seen_names.insert(base.to_lowercase()) {
            continue;
        }
        let mut buf = Vec::new();
        entry.read_to_end(&mut buf).map_err(|e| e.to_string())?;
        let dest = files_dir.join(&base);
        fs::write(&dest, &buf).map_err(|e| e.to_string())?;
        extracted.push(dest.to_string_lossy().into_owned());
    }

    if extracted.is_empty() {
        return Err("no .ttf/.otf font files found in archive".to_string());
    }

    report(DownloadProgress {
        id: id.to_owned(),
        done: 1,
        total: 1,
        file: fam.family.clone(),
        bytes: false,
    });

    Ok(DownloadResult {
        family: fam.family.clone(),
        families: vec![fam.family],
        paths: extracted,
        license_path: String::new(),
    })
}

pub fn clear_staging(id: &str) {
    let _ = fs::remove_dir_all(safe_stage_dir(id));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rewrites_legacy_gh_url_to_npm_cdn() {
        let legacy = "https://cdn.jsdelivr.net/gh/KonghaYao/chinese-free-web-font-storage@master/packages/bwckkt/dist/foo/result.css";
        assert_eq!(
            normalize_chinese_css_url(legacy),
            "https://cdn.jsdelivr.net/npm/@chinese-fonts/bwckkt/dist/foo/result.css"
        );
        assert_eq!(
            build_chinese_css_url("packages/bwckkt/dist/白无常可可体-Regular/result.css"),
            "https://cdn.jsdelivr.net/npm/@chinese-fonts/bwckkt/dist/%E7%99%BD%E6%97%A0%E5%B8%B8%E5%8F%AF%E5%8F%AF%E4%BD%93-Regular/result.css"
        );
    }

    #[test]
    fn parses_cn_font_split_css_and_matches_codepoints() {
        let css = r#"
@font-face{font-family:"BWCKKT";src:local("BWCKKT"),url("./03a015a7.woff2")format("woff2");font-style:normal;font-weight:400;unicode-range:U+1D,U+20-67;}
@font-face{font-family:"BWCKKT";src:local("BWCKKT"),url("./cc535027.woff2")format("woff2");font-style:normal;font-weight:400;unicode-range:U+4E00,U+767D,U+5B57;}
@font-face{font-family:"BWCKKT";src:local("BWCKKT"),url("./wild.woff2")format("woff2");unicode-range:U+68??;}
"#;
        let slices = parse_css_slices(css);
        assert_eq!(slices.len(), 3);
        assert_eq!(slices[0].0, "03a015a7.woff2");
        assert_eq!(slices[1].0, "cc535027.woff2");

        let r0 = parse_unicode_range(&slices[0].1);
        let r1 = parse_unicode_range(&slices[1].1);
        let r2 = parse_unicode_range(&slices[2].1);

        let zh = ['白' as u32];
        assert!(!ranges_match_any(&r0, &zh));
        assert!(ranges_match_any(&r1, &zh));

        let ascii = ['A' as u32];
        assert!(ranges_match_any(&r0, &ascii));

        let wild = [0x6850];
        assert!(ranges_match_any(&r2, &wild));
    }
}
