import { AnimatePresence, motion } from "motion/react";
import {
  ALargeSmall,
  ArrowUpDown,
  Check,
  CheckCheck,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns2,
  Filter,
  GalleryVerticalEnd,
  LayoutGrid,
  List,
  RefreshCw,
  Rows3,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { springSnappy, springSoft } from "../design/springs";
import { SIZES, useFontStore, type SortMode } from "../state/fontStore";
import type { Classification, FontFormat } from "../lib/ipc";
import { useLocalePref, useT, type TKey } from "../lib/i18n";

const SORT_MODES = ["name", "styles", "size", "glyphs"] as const satisfies readonly SortMode[];

const SORT_KEYS: Record<SortMode, TKey> = {
  name: "sort.name",
  styles: "sort.styles",
  size: "sort.size",
  glyphs: "sort.glyphs",
};

const FORMAT_FILTERS = ["otf", "ttf", "woff", "woff2"] as const;

const FEATURE_FILTERS = ["swsh", "salt", "dlig", "smcp", "onum", "frac"] as const;
const SOURCE_FILTERS = ["all", "system", "user"] as const;

function SortMenu() {
  const t = useT();
  const sort = useFontStore((s) => s.sort);
  const setSort = useFontStore((s) => s.setSort);
  const [open, setOpen] = useState(false);

  return (
    <div className="sort-wrap">
      <motion.button
        className={`sort-btn ${open ? "sort-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t(SORT_KEYS[sort])}
        title={t(SORT_KEYS[sort])}
        whileTap={{ scale: 0.96 }}
      >
        <ArrowUpDown size={13} strokeWidth={1.5} />
        <span className="topbar-label">{t(SORT_KEYS[sort])}</span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <>
            <div className="menu-backdrop" onClick={() => setOpen(false)} />
            <motion.ul
              className="sort-menu glass-e3"
              role="listbox"
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.13 } }}
              transition={springSnappy}
            >
              {SORT_MODES.map((mode) => (
                <li key={mode}>
                  <button
                    role="option"
                    aria-selected={sort === mode}
                    className={sort === mode ? "sort-item sort-active" : "sort-item"}
                    onClick={() => {
                      setSort(mode);
                      setOpen(false);
                    }}
                  >
                    <span>{t(SORT_KEYS[mode])}</span>
                    {sort === mode && <Check size={13} strokeWidth={2} />}
                  </button>
                </li>
              ))}
            </motion.ul>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

const CLASS_FILTERS = [
  "serif",
  "sans",
  "mono",
  "display",
  "script",
] as const satisfies readonly Classification[];

const SCRIPT_FILTERS = [
  "latin",
  "cyrillic",
  "greek",
  "arabic",
  "hebrew",
  "devanagari",
  "thai",
  "cjk",
  "korean",
  "vietnamese",
] as const;

function FilterMenu() {
  const t = useT();
  const classFilter = useFontStore((s) => s.classFilter);
  const toggleClassFilter = useFontStore((s) => s.toggleClassFilter);
  const scriptFilter = useFontStore((s) => s.scriptFilter);
  const toggleScriptFilter = useFontStore((s) => s.toggleScriptFilter);
  const variableOnly = useFontStore((s) => s.variableOnly);
  const setVariableOnly = useFontStore((s) => s.setVariableOnly);
  const toggleableOnly = useFontStore((s) => s.toggleableOnly);
  const setToggleableOnly = useFontStore((s) => s.setToggleableOnly);
  const formatFilter = useFontStore((s) => s.formatFilter);
  const toggleFormat = useFontStore((s) => s.toggleFormat);
  const featureFilter = useFontStore((s) => s.featureFilter);
  const toggleFeature = useFontStore((s) => s.toggleFeature);
  const sourceFilter = useFontStore((s) => s.sourceFilter);
  const setSourceFilter = useFontStore((s) => s.setSourceFilter);
  const charFilter = useFontStore((s) => s.charFilter);
  const charSearching = useFontStore((s) => s.charSearching);
  const setCharFilter = useFontStore((s) => s.setCharFilter);
  const [open, setOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setFilterQuery("");
      return;
    }
    requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);

  const fq = filterQuery.trim().toLowerCase();
  const matchFilter = (label: string, key?: string) =>
    !fq || label.toLowerCase().includes(fq) || (key ? key.toLowerCase().includes(fq) : false);

  const visibleSources = SOURCE_FILTERS.filter((s) => matchFilter(t(`source.${s}`), s));
  const visibleClasses = CLASS_FILTERS.filter((c) => matchFilter(t(`class.${c}`), c));
  const visibleScripts = SCRIPT_FILTERS.filter((sc) => matchFilter(t(`script.${sc}`), sc));
  const visibleFormats = FORMAT_FILTERS.filter((fmt) => matchFilter(t(`format.${fmt}`), fmt));
  const visibleFeatures = FEATURE_FILTERS.filter((tag) => matchFilter(t(`feat.${tag}`), tag));

  const clearAllFilters = () => {
    setSourceFilter("all");
    for (const c of classFilter) toggleClassFilter(c);
    for (const sc of scriptFilter) toggleScriptFilter(sc);
    for (const fmt of formatFilter) toggleFormat(fmt);
    for (const feat of featureFilter) toggleFeature(feat);
    setCharFilter("");
    if (variableOnly) setVariableOnly(false);
    if (toggleableOnly) setToggleableOnly(false);
  };

  const activeCount =
    classFilter.length +
    scriptFilter.length +
    formatFilter.length +
    featureFilter.length +
    (sourceFilter !== "all" ? 1 : 0) +
    (charFilter ? 1 : 0) +
    (variableOnly ? 1 : 0) +
    (toggleableOnly ? 1 : 0);

  return (
    <div className="sort-wrap">
      <motion.button
        className={`sort-btn ${open ? "sort-open" : ""} ${activeCount > 0 ? "filter-live" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("filter.aria")}
        whileTap={{ scale: 0.96 }}
      >
        <Filter size={13} strokeWidth={1.5} />
        {activeCount > 0 && <span className="filter-count tabular">{activeCount}</span>}
      </motion.button>
      <AnimatePresence>
        {open && (
          <>
            <div className="menu-backdrop" onClick={() => setOpen(false)} />
            <motion.ul
              className="sort-menu filter-menu glass-e3"
              role="listbox"
              aria-multiselectable
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.13 } }}
              transition={springSnappy}
            >
              <li className="filter-search-wrap" role="none">
                <input
                  ref={searchRef}
                  className="filter-search-input"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      if (filterQuery) setFilterQuery("");
                      else setOpen(false);
                    }
                  }}
                  placeholder={t("filter.searchPlaceholder")}
                  aria-label={t("filter.searchPlaceholder")}
                  spellCheck={false}
                />
                {activeCount > 0 && (
                  <button
                    type="button"
                    className="filter-clear-all"
                    onClick={clearAllFilters}
                  >
                    {t("filter.clearAll")}
                  </button>
                )}
              </li>
              {visibleSources.length > 0 && (
                <>
                  <li className="filter-heading" role="none">
                    {t("filter.show")}
                  </li>
                  {visibleSources.map((src) => (
                    <li key={src}>
                      <button
                        role="option"
                        aria-selected={sourceFilter === src}
                        className={sourceFilter === src ? "sort-item sort-active" : "sort-item"}
                        onClick={() => setSourceFilter(src)}
                      >
                        <span>{t(`source.${src}`)}</span>
                        {sourceFilter === src && <Check size={13} strokeWidth={2} />}
                      </button>
                    </li>
                  ))}
                </>
              )}
              {visibleClasses.length > 0 && (
                <>
                  <li className="sort-sep" role="none" />
                  <li className="filter-heading" role="none">
                    {t("filter.classification")}
                  </li>
                  {visibleClasses.map((c) => (
                    <li key={c}>
                      <button
                        role="option"
                        aria-selected={classFilter.includes(c)}
                        className={classFilter.includes(c) ? "sort-item sort-active" : "sort-item"}
                        onClick={() => toggleClassFilter(c)}
                      >
                        <span>{t(`class.${c}`)}</span>
                        {classFilter.includes(c) && <Check size={13} strokeWidth={2} />}
                      </button>
                    </li>
                  ))}
                </>
              )}
              {visibleScripts.length > 0 && (
                <>
                  <li className="sort-sep" role="none" />
                  <li className="filter-heading" role="none">
                    {t("filter.languageSupport")}
                  </li>
                  {visibleScripts.map((sc) => (
                    <li key={sc}>
                      <button
                        role="option"
                        aria-selected={scriptFilter.includes(sc)}
                        className={scriptFilter.includes(sc) ? "sort-item sort-active" : "sort-item"}
                        onClick={() => toggleScriptFilter(sc)}
                      >
                        <span>{t(`script.${sc}`)}</span>
                        {scriptFilter.includes(sc) && <Check size={13} strokeWidth={2} />}
                      </button>
                    </li>
                  ))}
                </>
              )}
              {visibleFormats.length > 0 && (
                <>
                  <li className="sort-sep" role="none" />
                  <li className="filter-heading" role="none">
                    {t("filter.fileFormat")}
                  </li>
                  {visibleFormats.map((fmt) => (
                    <li key={fmt}>
                      <button
                        role="option"
                        aria-selected={formatFilter.includes(fmt)}
                        className={formatFilter.includes(fmt) ? "sort-item sort-active" : "sort-item"}
                        onClick={() => toggleFormat(fmt as FontFormat)}
                      >
                        <span>{t(`format.${fmt}`)}</span>
                        {formatFilter.includes(fmt) && <Check size={13} strokeWidth={2} />}
                      </button>
                    </li>
                  ))}
                </>
              )}
              {visibleFeatures.length > 0 && (
                <>
                  <li className="sort-sep" role="none" />
                  <li className="filter-heading" role="none">
                    {t("filter.typography")}
                  </li>
                  {visibleFeatures.map((tag) => (
                    <li key={tag}>
                      <button
                        role="option"
                        aria-selected={featureFilter.includes(tag)}
                        className={featureFilter.includes(tag) ? "sort-item sort-active" : "sort-item"}
                        onClick={() => toggleFeature(tag)}
                      >
                        <span>{t(`feat.${tag}`)}</span>
                        {featureFilter.includes(tag) && <Check size={13} strokeWidth={2} />}
                      </button>
                    </li>
                  ))}
                </>
              )}
              <li className="sort-sep" role="none" />
              <li className="filter-heading" role="none">
                {t("filter.containsChar")}
              </li>
              <li className="filter-charrow" role="none">
                <input
                  className="filter-charinput"
                  value={charFilter}
                  maxLength={2}
                  spellCheck={false}
                  placeholder={t("filter.containsCharPlaceholder")}
                  aria-label={t("filter.containsChar")}
                  onChange={(e) => setCharFilter(e.target.value)}
                />
                <span className="filter-charnote">
                  {charSearching
                    ? t("filter.containsCharSearching")
                    : charFilter
                      ? `U+${charFilter.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`
                      : t("filter.containsCharHint")}
                </span>
                {charFilter && (
                  <button
                    className="search-clear"
                    onClick={() => setCharFilter("")}
                    aria-label={t("filter.containsCharClear")}
                  >
                    <X size={13} strokeWidth={2} />
                  </button>
                )}
              </li>
              <li className="sort-sep" role="none" />
              <li>
                <button
                  role="option"
                  aria-selected={variableOnly}
                  className={variableOnly ? "sort-item sort-active" : "sort-item"}
                  onClick={() => setVariableOnly(!variableOnly)}
                >
                  <span>{t("filter.variableOnly")}</span>
                  {variableOnly && <Check size={13} strokeWidth={2} />}
                </button>
              </li>
              <li>
                <button
                  role="option"
                  aria-selected={toggleableOnly}
                  className={toggleableOnly ? "sort-item sort-active" : "sort-item"}
                  onClick={() => setToggleableOnly(!toggleableOnly)}
                >
                  <span>{t("filter.toggleableOnly")}</span>
                  {toggleableOnly && <Check size={13} strokeWidth={2} />}
                </button>
              </li>
            </motion.ul>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function RescanButton() {
  const t = useT();
  const rescan = useFontStore((s) => s.rescan);
  const scanning = useFontStore((s) => s.phase === "scanning");
  return (
    <motion.button
      className="rescan-btn"
      aria-label={t("top.rescan")}
      disabled={scanning}
      onClick={() => void rescan()}
      whileTap={{ scale: 0.94 }}
    >
      <motion.span
        className="rescan-icon"
        animate={scanning ? { rotate: 360 } : { rotate: 0 }}
        transition={
          scanning
            ? { duration: 1.2, repeat: Infinity, ease: "linear" }
            : { duration: 0.2 }
        }
      >
        <RefreshCw size={14} strokeWidth={1.5} />
      </motion.span>
    </motion.button>
  );
}

function ExpandStylesButton() {
  const t = useT();
  const on = useFontStore((s) => s.expandStyles);
  const setExpandStyles = useFontStore((s) => s.setExpandStyles);
  const label = t(on ? "top.collapseStyles" : "top.expandStyles");
  return (
    <motion.button
      className={`rescan-btn ${on ? "expand-on" : ""}`}
      aria-label={label}
      aria-pressed={on}
      title={label}
      onClick={() => setExpandStyles(!on)}
      whileTap={{ scale: 0.94 }}
    >
      {on ? <ChevronsDownUp size={14} strokeWidth={1.5} /> : <ChevronsUpDown size={14} strokeWidth={1.5} />}
    </motion.button>
  );
}

function SelectAllButton() {
  const t = useT();
  const total = useFontStore((s) => s.visibleOrder.length);
  const all = useFontStore((s) => {
    if (s.visibleOrder.length === 0 || s.selection.length < s.visibleOrder.length) return false;
    const chosen = new Set(s.selection);
    return s.visibleOrder.every((f) => chosen.has(f));
  });
  const label = all ? t("sel.clear") : t("sel.selectAllCount", { count: total });
  return (
    <motion.button
      className={`rescan-btn ${all ? "expand-on" : ""}`}
      aria-label={label}
      aria-pressed={all}
      title={label}
      disabled={total === 0}
      onClick={() => {
        const st = useFontStore.getState();
        if (all) st.select(null);
        else st.selectAll();
      }}
      whileTap={{ scale: 0.94 }}
    >
      <CheckCheck size={14} strokeWidth={1.5} />
    </motion.button>
  );
}

function CompareButton() {
  const t = useT();
  const selection = useFontStore((s) => s.selection);
  const picking = useFontStore((s) => s.comparePicking);
  const openCompare = useFontStore((s) => s.openCompare);
  const setComparePicking = useFontStore((s) => s.setComparePicking);
  const armed = selection.length >= 2;
  return (
    <motion.button
      className={`compare-btn ${armed ? "compare-armed" : picking ? "compare-picking" : ""}`}
      aria-label={
        armed
          ? t("compare.ariaArmed", { count: Math.min(selection.length, 4) })
          : picking
            ? t("compare.ariaCancelPicking")
            : t("compare.ariaIdle")
      }
      onClick={() => {
        if (armed) openCompare(selection);
        else setComparePicking(!picking);
      }}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.96 }}
    >
      <Columns2 size={14} strokeWidth={1.5} />
      <span className="topbar-label">
        {armed
          ? t("compare.buttonCount", { count: Math.min(selection.length, 4) })
          : picking
            ? t("compare.picking", { count: selection.length })
            : t("compare.button")}
      </span>
    </motion.button>
  );
}

export function TopBar() {
  const t = useT();
  const navKind = useFontStore((s) => s.nav.kind);
  const onlineEnabled = useFontStore((s) => s.settings.onlineFontsEnabled);
  const onlineSource = useFontStore((s) => s.onlineSource);
  const setOnlineSource = useFontStore((s) => s.setOnlineSource);
  const onlineLoading = useFontStore((s) => s.onlineLoading);
  const nerdLoading = useFontStore((s) => s.nerdLoading);
  const communityLoading = useFontStore((s) => s.communityLoading);
  const onlineViewMode = useFontStore((s) => s.onlineViewMode);
  const setOnlineViewMode = useFontStore((s) => s.setOnlineViewMode);
  const loadOnline = useFontStore((s) => s.loadOnlineCatalogue);
  const loadNerd = useFontStore((s) => s.loadNerdCatalogue);
  const loadCommunity = useFontStore((s) => s.loadCommunityCatalogue);
  const sizeIndex = useFontStore((s) => s.sizeIndex);
  const setSizeIndex = useFontStore((s) => s.setSizeIndex);
  const viewMode = useFontStore((s) => s.viewMode);
  const setViewMode = useFontStore((s) => s.setViewMode);
  const listing = useFontStore(
    (s) => !["trash", "about", "online"].includes(s.nav.kind) && s.viewMode !== "waterfall",
  );

  const fill = (sizeIndex / (SIZES.length - 1)) * 100;

  const barRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(Infinity);
  useLayoutEffect(() => {
    if (navKind === "online" || navKind === "trash") return;
    const el = barRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [navKind]);
  const localePref = useLocalePref();
  const [fit, setFit] = useState({ wide: 640, stacked: 440 });
  useEffect(() => setFit({ wide: 640, stacked: 440 }), [localePref]);
  const stacked = width < 520;
  const compact = stacked ? width < fit.stacked : width < fit.wide;
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el || compact || !Number.isFinite(width)) return;
    if (el.scrollWidth <= el.clientWidth + 1) return;
    setFit((f) =>
      stacked ? { ...f, stacked: Math.max(f.stacked, width + 1) } : { ...f, wide: Math.max(f.wide, width + 1) },
    );
  });

  if (navKind === "trash" || (navKind === "online" && !onlineEnabled)) {
    return null;
  }

  const sizeControl = (
    <div className="topbar-size" style={{ "--fill": `${fill}%` } as CSSProperties}>
      <button
        type="button"
        className="sort-btn size-trigger"
        aria-label={t("top.sizeAria")}
        title={t("top.sizeAria")}
      >
        <ALargeSmall size={14} strokeWidth={1.6} />
        <span className="size-value tabular">{SIZES[sizeIndex]}</span>
      </button>
      <div className="size-popover">
        <div className="size-popover-inner glass-e3">
          <input
            type="range"
            min={0}
            max={SIZES.length - 1}
            step={1}
            value={sizeIndex}
            onChange={(e) => setSizeIndex(Number(e.target.value))}
            aria-label={t("top.sizeAria")}
          />
          <span className="size-value tabular">{SIZES[sizeIndex]}</span>
        </div>
      </div>
    </div>
  );

  if (navKind === "online") {
    const isLoading =
      onlineSource === "nerd"
        ? nerdLoading
        : onlineSource === "community"
          ? communityLoading
          : onlineLoading;
    const refresh = () => {
      if (onlineSource === "nerd") return loadNerd(true);
      if (onlineSource === "community") return loadCommunity(true);
      return loadOnline(true);
    };
    return (
      <motion.header
        ref={barRef}
        className="topbar topbar-online"
        initial={{ y: -32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ ...springSoft, delay: 0.06 }}
      >
        <div className="topbar-online-sources" role="tablist" aria-label={t("online.sources")}>
          {(["google", "nerd", "community", "sites"] as const).map((src) => (
            <button
              key={src}
              role="tab"
              aria-selected={onlineSource === src}
              className={`online-chip${onlineSource === src ? " online-chip-on" : ""}`}
              onClick={() => setOnlineSource(src)}
            >
              {t(`online.source.${src}`)}
            </button>
          ))}
        </div>

        {onlineSource !== "sites" && (
          <div className="topbar-online-right">
            {sizeControl}

            <motion.button
              className="sort-btn"
              onClick={() => void refresh()}
              disabled={isLoading}
              aria-label={t("online.refresh")}
              title={t("online.refresh")}
              whileTap={{ scale: 0.96 }}
            >
              <RefreshCw size={13} strokeWidth={1.6} className={isLoading ? "spin" : undefined} />
              <span className="topbar-label">{t("online.refresh")}</span>
            </motion.button>

            <div className="view-toggle" role="tablist" aria-label={t("top.viewMode")}>
              {(["rows", "grid", "list"] as const).map((mode) => (
                <motion.button
                  key={mode}
                  role="tab"
                  aria-label={t(
                    mode === "rows"
                      ? "online.viewRows"
                      : mode === "grid"
                        ? "palette.viewGrid"
                        : "palette.viewList",
                  )}
                  title={t(
                    mode === "rows"
                      ? "online.viewRows"
                      : mode === "grid"
                        ? "palette.viewGrid"
                        : "palette.viewList",
                  )}
                  aria-selected={onlineViewMode === mode}
                  className={`view-btn ${onlineViewMode === mode ? "view-btn-active" : ""}`}
                  onClick={() => setOnlineViewMode(mode)}
                  whileTap={{ scale: 0.94 }}
                >
                  {mode === "rows" ? (
                    <Rows3 size={15} strokeWidth={1.5} />
                  ) : mode === "grid" ? (
                    <LayoutGrid size={15} strokeWidth={1.5} />
                  ) : (
                    <List size={15} strokeWidth={1.5} />
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </motion.header>
    );
  }

  return (
    <motion.header
      ref={barRef}
      className={`topbar ${stacked ? "topbar-stacked" : ""} ${compact ? "topbar-compact" : ""}`}
      initial={{ y: -32, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...springSoft, delay: 0.06 }}
    >
      {sizeControl}

      <FilterMenu />

      <SortMenu />

      <CompareButton />

      <RescanButton />

      {listing && <SelectAllButton />}

      {viewMode === "grid" && <ExpandStylesButton />}

      <div className="view-toggle" role="tablist" aria-label={t("top.viewMode")}>
        {(["grid", "tiles", "list", "cards"] as const).map((mode) => {
          const label = t(
            mode === "grid"
              ? "online.viewRows"
              : mode === "tiles"
                ? "palette.viewGrid"
                : mode === "list"
                  ? "palette.viewList"
                  : "palette.viewCards",
          );
          return (
            <motion.button
              key={mode}
              role="tab"
              aria-label={label}
              title={label}
              aria-selected={viewMode === mode}
              className={`view-btn ${viewMode === mode ? "view-btn-active" : ""}`}
              onClick={() => setViewMode(mode)}
              whileTap={{ scale: 0.94 }}
            >
              {mode === "grid" ? (
                <Rows3 size={15} strokeWidth={1.5} />
              ) : mode === "tiles" ? (
                <LayoutGrid size={15} strokeWidth={1.5} />
              ) : mode === "list" ? (
                <List size={15} strokeWidth={1.5} />
              ) : (
                <GalleryVerticalEnd size={15} strokeWidth={1.5} />
              )}
            </motion.button>
          );
        })}
      </div>
    </motion.header>
  );
}
