import { listen } from "@tauri-apps/api/event";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowUpRight,
  Check,
  Copy,
  RefreshCw,
  Search,
  Star,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PillToggle } from "../design/primitives/PillToggle";
import { pathsToToggle } from "../lib/familyState";
import { useFontCss } from "../lib/fontLoader";
import { hydrateLocalePref, isLocalePref, setLocalePref, useT } from "../lib/i18n";
import { ipc, type FontFace } from "../lib/ipc";
import { applyTheme, type ThemePref } from "../lib/theme";
import {
  filterTrayFamilies,
  groupTrayFamilies,
  type TrayFamily,
  type TrayFilter,
} from "../lib/trayPopover";
import "../trayPopover.css";

const IS_LINUX =
  typeof document !== "undefined" && document.documentElement.dataset.platform === "linux";

interface RowProps {
  family: TrayFamily;
  highlighted: boolean;
  copied: boolean;
  busy: boolean;
  onHighlight: () => void;
  onToggleActive: (family: TrayFamily) => void;
  onToggleFavorite: (family: TrayFamily) => void;
  onCopyName: (name: string) => void;
  onOpenFamily: (name: string) => void;
}

function TrayFontRow({
  family,
  highlighted,
  copied,
  busy,
  onHighlight,
  onToggleActive,
  onToggleFavorite,
  onCopyName,
  onOpenFamily,
}: RowProps) {
  const t = useT();
  const { fontFamily } = useFontCss(family.leadFace);
  const statusClass = family.active ? "is-active" : family.partial ? "is-partial" : "";

  return (
    <div
      className={`tray-row${highlighted ? " is-highlighted" : ""}`}
      onMouseEnter={onHighlight}
      data-family={family.name}
    >
      <button
        type="button"
        className="tray-row-main"
        onClick={() => onOpenFamily(family.name)}
        title={t("tray.openInApp")}
      >
        <div
          className="tray-row-sample"
          style={fontFamily ? { fontFamily: `"${fontFamily}", var(--font-ui)` } : undefined}
        >
          {family.name}
        </div>
        <div className="tray-row-meta">
          <span className={`tray-status-dot ${statusClass}`} />
          <span className="tray-row-count tabular">
            {family.styleCount} {family.styleCount === 1 ? "style" : "styles"}
          </span>
          {family.formats[0] && (
            <span className="tray-row-format">{family.formats[0].toUpperCase()}</span>
          )}
          {!family.deactivatable && (
            <span className="tray-row-system">{t("tray.systemFont")}</span>
          )}
        </div>
      </button>

      <div className="tray-row-actions">
        <button
          type="button"
          className={`tray-icon-btn${family.favorite ? " is-fav" : ""}`}
          aria-label={family.name}
          onClick={() => onToggleFavorite(family)}
        >
          <Star size={13} strokeWidth={1.6} fill={family.favorite ? "currentColor" : "none"} />
        </button>

        <button
          type="button"
          className="tray-icon-btn"
          aria-label={t("tray.copyName")}
          title={copied ? t("tray.copied") : t("tray.copyName")}
          onClick={() => onCopyName(family.name)}
        >
          {copied ? <Check size={13} strokeWidth={1.8} /> : <Copy size={13} strokeWidth={1.5} />}
        </button>

        <button
          type="button"
          className="tray-icon-btn"
          aria-label={t("tray.openInApp")}
          title={t("tray.openInApp")}
          onClick={() => onOpenFamily(family.name)}
        >
          <ArrowUpRight size={13} strokeWidth={1.6} />
        </button>

        <div
          className="tray-row-toggle"
          title={!family.deactivatable ? t("tray.systemFont") : undefined}
        >
          <PillToggle
            on={family.active || family.partial}
            disabled={!family.deactivatable || busy}
            onChange={() => onToggleActive(family)}
            label={family.name}
          />
        </div>
      </div>
    </div>
  );
}

export function TrayPopover() {
  const t = useT();
  const [fonts, setFonts] = useState<FontFace[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [tags, setTags] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TrayFilter>("all");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [copiedName, setCopiedName] = useState<string | null>(null);
  const [busyFamilies, setBusyFamilies] = useState<Set<string>>(() => new Set());

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const applyPrefsSnapshot = useCallback((prefs: Record<string, unknown> | null) => {
    if (!prefs) return;
    const theme = (["dark", "light", "system"] as const).includes(prefs.themePref as ThemePref)
      ? (prefs.themePref as ThemePref)
      : "light";
    applyTheme(theme);
    if (isLocalePref(prefs.localePref)) {
      setLocalePref(prefs.localePref);
    } else {
      hydrateLocalePref("system");
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prefs, scanned, favs, tagMap] = await Promise.all([
        ipc.getPrefs().catch(() => null),
        ipc.scanFonts(),
        ipc.getFavorites().catch(() => [] as string[]),
        ipc.getTags().catch(() => ({} as Record<string, string[]>)),
      ]);
      applyPrefsSnapshot(prefs);
      setFonts(scanned);
      setFavorites(new Set(favs));
      setTags(tagMap);
    } finally {
      setLoading(false);
    }
  }, [applyPrefsSnapshot]);

  useEffect(() => {
    void loadAll();
    const unlistenPromises = [
      listen("tray-popover:shown", () => {
        requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
      }),
      listen<{ paths: string[]; active: boolean }>("state:activation-changed", (e) => {
        const touched = new Set(e.payload.paths);
        const active = e.payload.active;
        setFonts((prev) => prev.map((f) => (touched.has(f.path) ? { ...f, active } : f)));
      }),
      listen<{ family: string; favorite: boolean }>("state:favorite-changed", (e) => {
        const { family, favorite } = e.payload;
        setFavorites((prev) => {
          const next = new Set(prev);
          if (favorite) next.add(family);
          else next.delete(family);
          return next;
        });
      }),
      listen<Record<string, unknown>>("state:prefs-changed", (e) => {
        applyPrefsSnapshot(e.payload);
      }),
      listen("fonts:changed", () => {
        void loadAll();
      }),
    ];

    return () => {
      for (const p of unlistenPromises) {
        void p.then((fn) => fn());
      }
    };
  }, [applyPrefsSnapshot, loadAll]);

  const families = useMemo(
    () => groupTrayFamilies(fonts, favorites, tags),
    [fonts, favorites, tags],
  );

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let fav = 0;
    for (const f of families) {
      if (f.active || f.partial) active++;
      else inactive++;
      if (f.favorite) fav++;
    }
    return { all: families.length, active, inactive, favorites: fav };
  }, [families]);

  const visible = useMemo(
    () => filterTrayFamilies(families, query, filter),
    [families, query, filter],
  );

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, filter]);

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 58,
    overscan: 6,
  });

  const handleToggleActive = useCallback(async (family: TrayFamily) => {
    if (!family.deactivatable) return;
    const next = !(family.active || family.partial);
    const paths = pathsToToggle(family.faces, next);
    if (paths.length === 0) return;

    const pathSet = new Set(paths);
    setBusyFamilies((prev) => new Set(prev).add(family.name));
    setFonts((prev) => prev.map((f) => (pathSet.has(f.path) ? { ...f, active: next } : f)));

    try {
      await ipc.setFontsActive(paths, next);
    } catch {
      // Revert on failure
      setFonts((prev) => prev.map((f) => (pathSet.has(f.path) ? { ...f, active: !next } : f)));
    } finally {
      setBusyFamilies((prev) => {
        const copy = new Set(prev);
        copy.delete(family.name);
        return copy;
      });
    }
  }, []);

  const handleToggleFavorite = useCallback(async (family: TrayFamily) => {
    const next = !family.favorite;
    setFavorites((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(family.name);
      else copy.delete(family.name);
      return copy;
    });
    try {
      await ipc.setFavorite(family.name, next);
    } catch {
      setFavorites((prev) => {
        const copy = new Set(prev);
        if (!next) copy.add(family.name);
        else copy.delete(family.name);
        return copy;
      });
    }
  }, []);

  const handleCopyName = useCallback((name: string) => {
    void navigator.clipboard?.writeText(name).catch(() => {});
    setCopiedName(name);
    clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedName(null), 1400);
  }, []);

  const handleOpenMain = useCallback((familyName?: string) => {
    void ipc.openMainWindow(familyName ?? null);
  }, []);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (query) setQuery("");
        else void ipc.hideTrayPopover();
        return;
      }
      if (visible.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = Math.min(visible.length - 1, highlightIdx + 1);
        setHighlightIdx(next);
        virtualizer.scrollToIndex(next, { align: "auto" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = Math.max(0, highlightIdx - 1);
        setHighlightIdx(next);
        virtualizer.scrollToIndex(next, { align: "auto" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        const target = visible[highlightIdx];
        if (target) void handleToggleActive(target);
      }
    },
    [handleToggleActive, highlightIdx, query, virtualizer, visible],
  );

  const tabs: { id: TrayFilter; label: string; count: number }[] = [
    { id: "all", label: t("tray.filterAll"), count: counts.all },
    { id: "active", label: t("tray.filterActive"), count: counts.active },
    { id: "inactive", label: t("tray.filterInactive"), count: counts.inactive },
    { id: "favorites", label: t("tray.filterFavorites"), count: counts.favorites },
  ];

  return (
    <div className="tray-popover" onKeyDown={onKeyDown}>
      <header className="tray-header">
        <div className="tray-search-wrap">
          <Search size={14} strokeWidth={1.6} className="tray-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="tray-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("tray.searchPlaceholder")}
            autoFocus
          />
          {query && (
            <button
              type="button"
              className="tray-search-clear"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={t("tray.close")}
            >
              <X size={12} strokeWidth={1.8} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="tray-header-btn"
          title={t("tray.refresh")}
          aria-label={t("tray.refresh")}
          onClick={() => void loadAll()}
        >
          <RefreshCw size={13} strokeWidth={1.6} className={loading ? "tray-spin" : undefined} />
        </button>

        {IS_LINUX && (
          <button
            type="button"
            className="tray-header-btn"
            title={t("tray.close")}
            aria-label={t("tray.close")}
            onClick={() => void ipc.hideTrayPopover()}
          >
            <X size={14} strokeWidth={1.7} />
          </button>
        )}
      </header>

      <div className="tray-filters" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            className={`tray-filter-pill${filter === tab.id ? " is-active" : ""}`}
            onClick={() => setFilter(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="tray-filter-count tabular">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="tray-list-scroll" ref={scrollRef}>
        {visible.length === 0 ? (
          <div className="tray-empty">{t("tray.empty")}</div>
        ) : (
          <div
            className="tray-list-inner"
            style={{ height: `${virtualizer.getTotalSize()}px` }}
          >
            {virtualizer.getVirtualItems().map((vItem) => {
              const family = visible[vItem.index];
              return (
                <div
                  key={family.name}
                  className="tray-row-slot"
                  style={{
                    height: `${vItem.size}px`,
                    transform: `translateY(${vItem.start}px)`,
                  }}
                >
                  <TrayFontRow
                    family={family}
                    highlighted={vItem.index === highlightIdx}
                    copied={copiedName === family.name}
                    busy={busyFamilies.has(family.name)}
                    onHighlight={() => setHighlightIdx(vItem.index)}
                    onToggleActive={(fam) => void handleToggleActive(fam)}
                    onToggleFavorite={(fam) => void handleToggleFavorite(fam)}
                    onCopyName={handleCopyName}
                    onOpenFamily={(name) => handleOpenMain(name)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <footer className="tray-footer">
        <span className="tray-summary tabular">
          {t("tray.summary", { active: counts.active, inactive: counts.inactive })}
        </span>
        <button
          type="button"
          className="tray-open-main"
          onClick={() => handleOpenMain()}
        >
          <span>{t("tray.openMain")}</span>
          <ArrowUpRight size={13} strokeWidth={1.6} />
        </button>
      </footer>
    </div>
  );
}
