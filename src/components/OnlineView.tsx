import { useVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, motion } from "motion/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Download, ExternalLink, Globe, RefreshCw, Search, Settings2, X } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { spring, springSnappy } from "../design/springs";
import { PillToggle } from "../design/primitives/PillToggle";
import { SIZES, useFontStore } from "../state/fontStore";
import { useT, type TKey } from "../lib/i18n";
import { usePathFontCss } from "../lib/fontLoader";
import { cardFontName, useCardPreview } from "../lib/cardPreview";
import type { OnlineFamily } from "../lib/ipc";
import { NerdBrowser } from "./NerdBrowser";
import { CommunityBrowser } from "./CommunityBrowser";
import { FontSitesBrowser } from "./FontSitesBrowser";
import { ago } from "../lib/ago";
import { previewText } from "../lib/familyState";
import { folderLabel } from "../lib/folders";

const CATEGORIES = ["sans-serif", "serif", "display", "handwriting", "monospace", "icons"] as const;
const LICENSES = ["OFL-1.1", "Apache-2.0", "UFL-1.0"] as const;

function catKey(c: string): TKey {
  return (CATEGORIES.includes(c as (typeof CATEGORIES)[number]) ? `online.cat.${c}` : "online.cat.other") as TKey;
}

function licenseShort(spdx: string): string {
  if (spdx === "OFL-1.1") return "OFL";
  if (spdx === "Apache-2.0") return "Apache";
  if (spdx === "UFL-1.0") return "UFL";
  return spdx;
}

export function OnlineView() {
  const t = useT();
  const enabled = useFontStore((s) => s.settings.onlineFontsEnabled);
  const source = useFontStore((s) => s.onlineSource);
  const setSettingsOpen = useFontStore((s) => s.setSettingsOpen);

  if (!enabled) {
    return (
      <motion.div className="empty-state" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <span className="empty-tile"><Globe size={26} strokeWidth={1.5} /></span>
        <h2>{t("online.offTitle")}</h2>
        <p>{t("online.offBody")}</p>
        <button className="online-cta" onClick={() => setSettingsOpen(true)}>
          <Settings2 size={14} strokeWidth={1.5} /> {t("online.openSettings")}
        </button>
      </motion.div>
    );
  }

  return (
    <div className="online-shell">
      {source === "nerd" ? (
        <NerdBrowser />
      ) : source === "community" ? (
        <CommunityBrowser />
      ) : source === "sites" ? (
        <FontSitesBrowser />
      ) : (
        <GoogleBrowser />
      )}
    </div>
  );
}

function GoogleBrowser() {
  const t = useT();
  const enabled = useFontStore((s) => s.settings.onlineFontsEnabled);
  const families = useFontStore((s) => s.onlineFamilies);
  const fetchedAt = useFontStore((s) => s.onlineFetchedAt);
  const loading = useFontStore((s) => s.onlineLoading);
  const error = useFontStore((s) => s.onlineError);
  const query = useFontStore((s) => s.onlineQuery);
  const category = useFontStore((s) => s.onlineCategory);
  const license = useFontStore((s) => s.onlineLicense);
  const variableOnly = useFontStore((s) => s.onlineVariableOnly);
  const detail = useFontStore((s) => s.onlineDetail);
  const detailLoading = useFontStore((s) => s.onlineDetailLoading);
  const downloading = useFontStore((s) => s.onlineDownloading);
  const progress = useFontStore((s) => s.onlineProgress);
  const previewPath = useFontStore((s) => s.onlinePreviewPath);
  const sampleText = useFontStore((s) => s.sampleText);
  const previewUppercase = useFontStore((s) => s.previewUppercase);
  const sizeIndex = useFontStore((s) => s.sizeIndex);
  const onlineViewMode = useFontStore((s) => s.onlineViewMode);
  const extraDirs = useFontStore((s) => s.settings.extraDirs);
  const onlineDownloadDir = useFontStore((s) => s.onlineDownloadDir);
  const setOnlineDownloadDir = useFontStore((s) => s.setOnlineDownloadDir);
  const previewFamily = usePathFontCss(detail ? detail.id : null, previewPath);
  const installedFamilies = useFontStore((s) => s.fonts);

  const load = useFontStore((s) => s.loadOnlineCatalogue);
  const setQuery = useFontStore((s) => s.setOnlineQuery);
  const setCategory = useFontStore((s) => s.setOnlineCategory);
  const setLicense = useFontStore((s) => s.setOnlineLicense);
  const setVariableOnly = useFontStore((s) => s.setOnlineVariableOnly);
  const openFamily = useFontStore((s) => s.openOnlineFamily);
  const closeFamily = useFontStore((s) => s.closeOnlineFamily);
  const install = useFontStore((s) => s.installOnlineFamily);

  const [draft, setDraft] = useState(query);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setQuery(draft.trim()), 300);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [draft, setQuery]);

  useEffect(() => {
    if (enabled && families === null && !loading) void load(false);
  }, [enabled, families, loading, load]);

  const installedNames = useMemo(
    () => new Set(installedFamilies.map((f) => f.family.toLowerCase())),
    [installedFamilies],
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const updateCols = () => {
      const next = Math.max(1, Math.floor((el.clientWidth + 12) / (220 + 12)));
      setCols((prev) => (prev === next ? prev : next));
    };
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, [families]);

  const handleOpen = useCallback((id: string) => {
    void openFamily(id);
  }, [openFamily]);

  const visible = useMemo(() => {
    if (!families) return [];
    const q = query.toLowerCase();
    return families.filter((f) => {
      if (q && !f.family.toLowerCase().includes(q) && !f.id.includes(q)) return false;
      if (category && f.category !== category) return false;
      if (license && f.license !== license) return false;
      if (variableOnly && !f.variable) return false;
      return true;
    });
  }, [families, query, category, license, variableOnly]);

  const effectiveCols = onlineViewMode === "grid" ? cols : 1;
  const previewSize =
    onlineViewMode === "rows"
      ? SIZES[sizeIndex]
      : onlineViewMode === "list"
        ? 18
        : Math.min(SIZES[sizeIndex], 32);
  const rowGap = onlineViewMode === "list" ? 0 : 12;
  const rowHeight =
    onlineViewMode === "list"
      ? 42
      : onlineViewMode === "rows"
        ? Math.round(previewSize * 1.3) + 84
        : Math.round(previewSize * 1.35) + 108;
  const rowCount = Math.ceil(visible.length / effectiveCols);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 3,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, effectiveCols, onlineViewMode, virtualizer]);

  if (error && !families) {
    return (
      <motion.div className="empty-state" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <span className="empty-tile"><Globe size={26} strokeWidth={1.5} /></span>
        <h2>{t("online.errorTitle")}</h2>
        <p className="detail-mono">{error}</p>
        <button className="online-cta" onClick={() => void load(true)}>
          <RefreshCw size={14} strokeWidth={1.5} /> {t("online.retry")}
        </button>
      </motion.div>
    );
  }

  if (loading && !families) {
    return (
      <motion.div className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={spring}>
        <span className="empty-tile"><Globe size={26} strokeWidth={1.5} /></span>
        <h2>{t("online.loadingTitle")}</h2>
        <p>{t("online.loadingBody")}</p>
      </motion.div>
    );
  }

  return (
    <div className="online-view">
      <div className="online-bar">
        <div className="online-search">
          <Search size={14} strokeWidth={1.5} className="online-search-icon" />
          <input
            className="online-search-input"
            type="text"
            value={draft}
            placeholder={t("online.searchPlaceholder")}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={t("online.searchPlaceholder")}
          />
          {draft && (
            <button className="search-clear" onClick={() => setDraft("")} aria-label={t("top.searchClear")}>
              <X size={12} strokeWidth={2} />
            </button>
          )}
        </div>
        <div className="online-chips" role="group" aria-label={t("online.categories")}>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              className={`online-chip${category === c ? " online-chip-on" : ""}`}
              onClick={() => setCategory(category === c ? null : c)}
            >
              {t(catKey(c))}
            </button>
          ))}
        </div>
        <span className="online-bar-sep" aria-hidden="true" />
        <div className="online-chips" role="group" aria-label={t("online.licences")}>
          {LICENSES.map((l) => (
            <button
              key={l}
              className={`online-chip${license === l ? " online-chip-on" : ""}`}
              onClick={() => setLicense(license === l ? null : l)}
              title={l}
            >
              {licenseShort(l)}
            </button>
          ))}
        </div>
        <span className="online-bar-sep" aria-hidden="true" />
        <label className="online-variable">
          <PillToggle on={variableOnly} onChange={setVariableOnly} label={t("online.variableOnly")} />
          <span>{t("online.variableOnly")}</span>
        </label>
        <div className="online-meta-inline" title={t("online.hostsLine")}>
          <span className="tabular">{t("online.showing", { shown: visible.length, total: families?.length ?? 0 })}</span>
          {fetchedAt && <span>· {ago(fetchedAt, t)}</span>}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 48 }}>
          <h2>{t("online.noMatchTitle")}</h2>
          <p>{t("online.noMatchBody")}</p>
        </div>
      ) : onlineViewMode === "list" ? (
        <div className="online-list-wrap">
          <div className="online-list-header">
            <span>{t("list.family")}</span>
            <span>{t("online.colCategory")}</span>
            <span>{t("list.styles")}</span>
            <span>{t("online.colLicense")}</span>
            <span>{t("list.active")}</span>
          </div>
          <div ref={scrollRef} className="online-virtual-scroll">
            <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
              {virtualizer.getVirtualItems().map((row) => {
                const f = visible[row.index];
                if (!f) return null;
                const installed = installedNames.has(f.family.toLowerCase());
                return (
                  <button
                    key={row.key}
                    className="online-list-row"
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: rowHeight,
                      transform: `translateY(${row.start}px)`,
                    }}
                    onClick={() => handleOpen(f.id)}
                  >
                    <span className="online-list-name">
                      <span className="card-name">{f.family}</span>
                      {f.variable && <span className="badge badge-variable">VAR</span>}
                    </span>
                    <span className="online-list-cell">{t(catKey(f.category))}</span>
                    <span className="online-list-cell tabular">{f.weights.length * f.styles.length}</span>
                    <span className="online-list-cell">{licenseShort(f.license)}</span>
                    <span className="online-list-status">
                      {installed && <span className="badge online-badge-have">{t("online.inLibrary")}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div ref={scrollRef} className="online-virtual-scroll">
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((row) => (
              <div
                key={row.key}
                className="online-virtual-row"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: rowHeight - rowGap,
                  transform: `translateY(${row.start}px)`,
                  gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
                }}
              >
                {visible.slice(row.index * effectiveCols, row.index * effectiveCols + effectiveCols).map((f) => (
                  <OnlineCard
                    key={f.id}
                    f={f}
                    installed={installedNames.has(f.family.toLowerCase())}
                    text={previewText(sampleText, f.family, previewUppercase)}
                    size={previewSize}
                    wide={onlineViewMode === "rows"}
                    onOpen={handleOpen}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <AnimatePresence>
        {(detail || detailLoading) && (
          <motion.div
            className="online-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !downloading && closeFamily()}
          >
            <motion.div
              className="online-detail"
              role="dialog"
              aria-modal="true"
              aria-label={detail?.family ?? t("online.loadingTitle")}
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={springSnappy}
              onClick={(e) => e.stopPropagation()}
            >
              {detailLoading || !detail ? (
                <div className="online-detail-loading">{t("online.loadingDetail")}</div>
              ) : (
                <>
                  <div className="online-detail-head">
                    <div>
                      <h2 className="online-detail-name">{detail.family}</h2>
                      <div className="online-detail-sub">
                        {detail.designer && <span>{t("online.by", { name: detail.designer })}</span>}
                        <span>· {t(catKey(detail.category))}</span>
                        <span>· {t("online.fileCount", { count: detail.files.length })}</span>
                      </div>
                    </div>
                    <button className="search-clear" onClick={closeFamily} disabled={!!downloading} aria-label={t("online.close")}>
                      <X size={14} strokeWidth={2} />
                    </button>
                  </div>

                  <div className="online-preview" aria-live="polite">
                    {previewFamily ? (
                      <p
                        className="online-preview-text"
                        style={{ fontFamily: `"${previewFamily}"`, fontSize: SIZES[sizeIndex] }}
                      >
                        {previewText(sampleText, detail.family, previewUppercase)}
                      </p>
                    ) : (
                      <p className="online-preview-text online-preview-pending">
                        {t("online.previewLoading")}
                      </p>
                    )}
                  </div>

                  <div className="online-licence">
                    <div className="online-licence-row">
                      <span className="online-licence-name">{detail.licenseName}</span>
                      <button className="online-link" onClick={() => void openUrl(detail.licenseUrl)}>
                        {t("online.fullText")} <ExternalLink size={11} strokeWidth={1.5} />
                      </button>
                    </div>
                    {detail.reservedFontName && (
                      <div className="online-licence-rfn">
                        {t("online.reservedFontName", { name: detail.reservedFontName })}
                      </div>
                    )}
                    <div className="online-licence-copy detail-mono">{detail.copyright}</div>
                  </div>

                  <ul className="online-files">
                    {detail.files.map((f) => (
                      <li key={f.filename}>
                        <span>{f.fullName || f.postScriptName}</span>
                        <span className="detail-mono online-file-name">{f.filename}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="online-detail-foot">
                    <span className="online-source detail-mono">
                      {t("online.sourceLine", { dir: detail.sourceDir, id: detail.id.replace(/-/g, "") })}
                    </span>
                    {extraDirs.length > 0 && (
                      <select
                        className="online-dest-select"
                        aria-label={t("online.destAria")}
                        value={onlineDownloadDir && extraDirs.includes(onlineDownloadDir) ? onlineDownloadDir : ""}
                        onChange={(e) => setOnlineDownloadDir(e.target.value || null)}
                        disabled={!!downloading}
                      >
                        <option value="">{t("online.destSystem")}</option>
                        {extraDirs.map((dir) => (
                          <option key={dir} value={dir}>
                            {t("online.destWatchedPrefix")}
                            {folderLabel(dir)}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      className="online-download"
                      onClick={() => void install(detail.id)}
                      disabled={!!downloading}
                    >
                      {downloading === detail.id ? (
                        <>
                          <RefreshCw size={14} strokeWidth={1.5} className="spin" />
                          {progress && progress.total > 0
                            ? t("online.downloadingProgress", { done: progress.done, total: progress.total })
                            : t("online.downloading")}
                        </>
                      ) : (
                        <>
                          <Download size={14} strokeWidth={1.5} /> {t("online.addToLibrary")}
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const OnlineCard = memo(function OnlineCard({
  f,
  installed,
  text,
  size,
  wide,
  onOpen,
}: {
  f: OnlineFamily;
  installed: boolean;
  text: string;
  size: number;
  wide: boolean;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const preview = useCardPreview(f.id, ref, f.subsets.includes("latin"));
  return (
    <article
      ref={ref}
      className={`family-card online-card${wide ? " online-card-wide" : ""}`}
      tabIndex={0}
      role="button"
      aria-label={f.family}
      onClick={() => onOpen(f.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(f.id);
        }
      }}
    >
      <div className="card-head">
        <span className="card-name">{f.family}</span>
        {f.variable && <span className="badge badge-variable">VAR</span>}
        {installed && <span className="badge online-badge-have">{t("online.inLibrary")}</span>}
        <span className="card-spacer" />
        {wide && (
          <span className="online-card-head-meta">
            <span>{t(catKey(f.category))}</span>
            <span>· {t("online.styleCount", { count: f.weights.length * f.styles.length })}</span>
            <span>· {licenseShort(f.license)}</span>
          </span>
        )}
      </div>
      <div className="online-card-preview" style={{ fontSize: size, height: Math.round(size * (wide ? 1.3 : 1.35)) }} aria-hidden="true">
        {preview === "loaded" ? (
          <span className="online-card-text" style={{ fontFamily: `"${cardFontName(f.id)}"` }}>
            {text}
          </span>
        ) : preview === "pending" ? (
          <span className="skeleton preview-skeleton" />
        ) : (
          <span className="online-card-none">{t("online.openForPreview")}</span>
        )}
      </div>
      {!wide && (
        <div className="online-card-meta">
          <span>{t(catKey(f.category))}</span>
          <span>· {t("online.styleCount", { count: f.weights.length * f.styles.length })}</span>
          <span>· {licenseShort(f.license)}</span>
        </div>
      )}
    </article>
  );
});
