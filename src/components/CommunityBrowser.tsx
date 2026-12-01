import { useVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, motion } from "motion/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Download, ExternalLink, Globe, RefreshCw, Search, X } from "lucide-react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { spring, springSnappy } from "../design/springs";
import { SIZES, useFontStore } from "../state/fontStore";
import { useT, type TKey } from "../lib/i18n";
import { usePathFontCss } from "../lib/fontLoader";
import { communityCardFontName, useCommunityCardPreview, useCommunitySlicePreview } from "../lib/cardPreview";
import type { CommunityFamily } from "../lib/ipc";
import { ago } from "../lib/ago";
import { previewText } from "../lib/familyState";
import { folderLabel } from "../lib/folders";

const CATEGORIES = ["sans", "serif", "kai", "handwriting", "display", "mono"] as const;

function compact(s: string): string {
  return s.toLowerCase().replace(/[\s\-_]+/g, "");
}

function mb(bytes: number): string {
  return (bytes / 1048576).toFixed(1);
}

function catLabelKey(cat: string): TKey {
  switch (cat) {
    case "sans":
      return "online.cat.sans-serif";
    case "serif":
      return "online.cat.serif";
    case "kai":
      return "community.cat.kai";
    case "handwriting":
      return "online.cat.handwriting";
    case "display":
      return "online.cat.display";
    case "mono":
      return "online.cat.monospace";
    default:
      return "online.cat.other";
  }
}

export function CommunityBrowser() {
  const t = useT();
  const families = useFontStore((s) => s.communityFamilies);
  const fetchedAt = useFontStore((s) => s.communityFetchedAt);
  const loading = useFontStore((s) => s.communityLoading);
  const error = useFontStore((s) => s.communityError);
  const detail = useFontStore((s) => s.communityDetail);
  const previewPath = useFontStore((s) => s.communityPreviewPath);
  const downloading = useFontStore((s) => s.onlineDownloading);
  const progress = useFontStore((s) => s.onlineProgress);
  const sampleText = useFontStore((s) => s.sampleText);
  const previewUppercase = useFontStore((s) => s.previewUppercase);
  const sizeIndex = useFontStore((s) => s.sizeIndex);
  const onlineViewMode = useFontStore((s) => s.onlineViewMode);
  const onlineDownloadDir = useFontStore((s) => s.onlineDownloadDir);
  const setOnlineDownloadDir = useFontStore((s) => s.setOnlineDownloadDir);
  const extraDirs = useFontStore((s) => s.settings.extraDirs);
  const installed = useFontStore((s) => s.fonts);
  const load = useFontStore((s) => s.loadCommunityCatalogue);
  const openFamily = useFontStore((s) => s.openCommunityFamily);
  const closeFamily = useFontStore((s) => s.closeCommunityFamily);
  const install = useFontStore((s) => s.installCommunityFamily);
  const previewFamily = usePathFontCss(detail ? `community-${detail.id}` : null, previewPath);

  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"" | "freefont" | "fontshare">("");
  const [category, setCategory] = useState<string>("");

  useEffect(() => {
    if (families === null && !loading && !error) void load(false);
  }, [families, loading, error, load]);

  const installedNames = useMemo(() => new Set(installed.map((f) => compact(f.family))), [installed]);

  const visible = useMemo(() => {
    if (!families) return [];
    const q = compact(query);
    return families.filter((f) => {
      if (sourceFilter && f.source !== sourceFilter) return false;
      if (category && f.category !== category) return false;
      if (q && !compact(f.family).includes(q) && !compact(f.categoryLabel).includes(q)) return false;
      return true;
    });
  }, [families, query, sourceFilter, category]);

  const isInstalled = (f: CommunityFamily) => installedNames.has(f.familyKey);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setCols(Math.max(1, Math.floor((w + 12) / (220 + 12))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [families]);

  const effectiveCols = onlineViewMode === "grid" ? cols : 1;
  const rowGap = onlineViewMode === "list" ? 0 : onlineViewMode === "rows" ? 10 : 12;
  const previewSize = Math.min(SIZES[sizeIndex], onlineViewMode === "rows" ? 44 : 32);
  const rowHeight =
    onlineViewMode === "list"
      ? 40
      : onlineViewMode === "rows"
        ? Math.round(previewSize * 1.3) + 74
        : Math.round(previewSize * 1.35) + 108;
  const rowCount = Math.ceil(visible.length / effectiveCols);
  const handleOpen = useCallback((id: string) => void openFamily(id), [openFamily]);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 3,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rowHeight, effectiveCols, visible.length]);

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

  if (!families) {
    return (
      <motion.div className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={spring}>
        <span className="empty-tile"><Globe size={26} strokeWidth={1.5} /></span>
        <h2>{t("online.loadingTitle")}</h2>
        <p>{t("community.loadingBody")}</p>
      </motion.div>
    );
  }

  const busy = detail !== null && downloading === `community:${detail.id}`;

  return (
    <div className="online-view">
      <div className="online-bar">
        <div className="online-search">
          <Search size={14} strokeWidth={1.5} className="online-search-icon" />
          <input
            className="online-search-input"
            type="text"
            value={query}
            placeholder={t("community.searchPlaceholder")}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("community.searchPlaceholder")}
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery("")} aria-label={t("top.searchClear")}>
              <X size={12} strokeWidth={2} />
            </button>
          )}
        </div>
        <div className="online-chips">
          <button
            className={`online-chip ${sourceFilter === "" ? "online-chip-on" : ""}`}
            onClick={() => setSourceFilter("")}
          >
            {t("community.allSources")}
          </button>
          {(
            [
              ["freefont", "Free Font"],
              ["fontshare", "Fontshare"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={`online-chip ${sourceFilter === id ? "online-chip-on" : ""}`}
              onClick={() => setSourceFilter(sourceFilter === id ? "" : id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="online-chips">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              className={`online-chip ${category === c ? "online-chip-on" : ""}`}
              onClick={() => setCategory(category === c ? "" : c)}
            >
              {t(catLabelKey(c))}
            </button>
          ))}
        </div>
      </div>

      <div className="online-meta">
        <span className="tabular">{t("online.showing", { shown: visible.length, total: families.length })}</span>
        {fetchedAt && <span>· {ago(fetchedAt, t)}</span>}
        <span className="online-hosts detail-mono">{t("community.hostsLine")}</span>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 48 }}>
          <h2>{t("online.noMatchTitle")}</h2>
          <p>{t("online.noMatchBody")}</p>
        </div>
      ) : (
        <div ref={scrollRef} className="online-virtual-scroll">
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((vRow) => {
              const start = vRow.index * effectiveCols;
              const slice = visible.slice(start, start + effectiveCols);
              return (
                <div
                  key={vRow.key}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    height: vRow.size - rowGap,
                    transform: `translateY(${vRow.start}px)`,
                    display: "grid",
                    gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
                    gap: rowGap,
                  }}
                >
                  {slice.map((f) => (
                    <CommunityCard
                      key={f.id}
                      f={f}
                      installed={isInstalled(f)}
                      text={previewText(sampleText, f.family, previewUppercase)}
                      size={previewSize}
                      wide={onlineViewMode === "rows"}
                      list={onlineViewMode === "list"}
                      onOpen={handleOpen}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AnimatePresence>
        {detail && (
          <motion.div
            className="online-detail-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && closeFamily()}
          >
            <motion.div
              className="online-detail"
              role="dialog"
              aria-modal="true"
              aria-label={detail.family}
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={springSnappy}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="online-detail-head">
                <div>
                  <h2 className="online-detail-name">{detail.family}</h2>
                  <div className="online-detail-sub">
                    <span>{detail.sourceLabel}</span>
                    <span>· {detail.categoryLabel}</span>
                    {detail.sizeBytes > 0 && <span>· {mb(detail.sizeBytes)} MB</span>}
                    {detail.stylesCount > 1 && <span>· {detail.stylesCount} styles</span>}
                  </div>
                </div>
                <button className="search-clear" onClick={closeFamily} disabled={busy} aria-label={t("online.close")}>
                  <X size={14} strokeWidth={2} />
                </button>
              </div>

              <div className="online-preview" aria-live="polite">
                {previewFamily ? (
                  <p className="online-preview-text" style={{ fontFamily: `"${previewFamily}"`, fontSize: SIZES[sizeIndex] }}>
                    {previewText(sampleText, detail.family, previewUppercase)}
                  </p>
                ) : (
                  <p className="online-preview-text online-preview-pending">{t("online.previewLoading")}</p>
                )}
              </div>

              <div className="online-licence">
                <div className="online-licence-row">
                  <span className="online-licence-name">{detail.license}</span>
                  {detail.homeUrl && (
                    <button
                      className="online-link"
                      onClick={() => void openUrl(detail.homeUrl)}
                    >
                      {t("community.homepage")} <ExternalLink size={11} strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              </div>

              <div className="online-detail-foot">
                <span className="online-source detail-mono">{detail.sourceLabel}</span>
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
                  {busy ? (
                    <>
                      <RefreshCw size={14} strokeWidth={1.5} className="spin" />
                      {progress && progress.total > 0
                        ? `${progress.done}/${progress.total}`
                        : t("online.downloading")}
                    </>
                  ) : (
                    <>
                      <Download size={14} strokeWidth={1.5} /> {t("online.addToLibrary")}
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const CommunityCard = memo(function CommunityCard({
  f,
  installed,
  text,
  size,
  wide,
  list,
  onOpen,
}: {
  f: CommunityFamily;
  installed: boolean;
  text: string;
  size: number;
  wide: boolean;
  list: boolean;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const isFontsharePreview = !list && f.source === "fontshare" && Boolean(f.previewUrl);
  const isCssPreview = !list && !isFontsharePreview && Boolean(f.previewCssUrl);
  const fsPreview = useCommunityCardPreview(f.id, ref, isFontsharePreview);
  const cssPreview = useCommunitySlicePreview(f.id, text, ref, isCssPreview);
  const preview = isFontsharePreview ? fsPreview : isCssPreview ? cssPreview : "failed";

  return (
    <article
      ref={ref}
      className={`family-card online-card ${list ? "online-card-list" : wide ? "online-card-row" : ""}`}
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
        <span className="card-spacer" />
        <span className="badge">{f.sourceLabel}</span>
        {installed && <span className="badge online-badge-have">{t("online.inLibrary")}</span>}
      </div>
      {!list && (
        <div
          className="online-card-preview"
          style={{ fontSize: size, height: Math.round(size * (wide ? 1.3 : 1.35)) }}
          aria-hidden="true"
        >
          {preview === "loaded" ? (
            <span className="online-card-text" style={{ fontFamily: `"${communityCardFontName(f.id)}"` }}>
              {text}
            </span>
          ) : preview === "pending" ? (
            <span className="skeleton preview-skeleton" />
          ) : (
            <span className="online-card-none">{t("online.openForPreview")}</span>
          )}
        </div>
      )}
      {!list && (
        <div className="online-card-meta">
          <span>{f.categoryLabel}</span>
          <span>· {f.license}</span>
          {f.sizeBytes > 0 && <span>· {mb(f.sizeBytes)} MB</span>}
        </div>
      )}
    </article>
  );
});
