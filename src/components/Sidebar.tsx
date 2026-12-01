import { motion } from "motion/react";
import { ChevronDown, ChevronRight, Download, FileText, Folder, FolderOpen, FolderPlus, Globe, Pencil, History, Keyboard, Library, Plus, Power, PowerOff, Search, Star, Tag, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { openContextMenu } from "../design/primitives/ContextMenu";
import { spring, springSoft, staggerDelay } from "../design/springs";
import { familiesFor, navKey, useFontStore, type Family, type Nav } from "../state/fontStore";
import { isWatchedOnlyFamily } from "../lib/search";
import { exportCollection, exportFontList } from "../lib/menus";
import { buildFolderTree, folderLabel, inFolder, type FolderTreeNode } from "../lib/folders";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { toast } from "../design/primitives/Toast";
import { t as translate, useT } from "../lib/i18n";

function NavRow({
  nav,
  isActive,
  icon,
  label,
  count,
  kbd,
  tour,
  index,
  title,
  expand,
  onContextMenu,
}: {
  nav: Nav;
  isActive?: boolean;
  icon: React.ReactNode;
  label: string;
  count?: number;
  kbd?: string;
  tour?: string;
  index: number;
  title?: string;
  expand?: { expanded: boolean; onToggle: () => void };
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const current = useFontStore((s) => s.nav);
  const setNav = useFontStore((s) => s.setNav);
  const active = isActive ?? navKey(current) === navKey(nav);
  const tooltip =
    count !== undefined ? `${title ?? label} (${count})` : (title ?? label);
  const content = (
    <>
      {active && (
        <motion.span className="nav-pill" layoutId="nav-pill" transition={spring} />
      )}
      <span className="nav-icon">{icon}</span>
      {expand ? (
        <span className="folder-tree-name-wrap">
          <span className="nav-label">{label}</span>
          <button
            type="button"
            className="folder-tree-chevron"
            aria-label={label}
            aria-expanded={expand.expanded}
            onClick={(e) => {
              e.stopPropagation();
              expand.onToggle();
            }}
          >
            {expand.expanded ? (
              <ChevronDown size={11} strokeWidth={2} />
            ) : (
              <ChevronRight size={11} strokeWidth={2} />
            )}
          </button>
        </span>
      ) : (
        <span className="nav-label">{label}</span>
      )}
      {count !== undefined && <span className="nav-count tabular">{count}</span>}
      {kbd && <kbd className="kbd nav-kbd">{kbd}</kbd>}
    </>
  );
  if (expand) {
    return (
      <motion.div
        role="button"
        tabIndex={0}
        className={`nav-row ${active ? "nav-active" : ""}`}
        data-tour={tour}
        onClick={() => setNav(nav)}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            setNav(nav);
          }
        }}
        onContextMenu={onContextMenu}
        title={tooltip}
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ ...springSoft, delay: staggerDelay(index) }}
        whileTap={{ scale: 0.97 }}
      >
        {content}
      </motion.div>
    );
  }
  return (
    <motion.button
      className={`nav-row ${active ? "nav-active" : ""}`}
      data-tour={tour}
      onClick={() => setNav(nav)}
      onContextMenu={onContextMenu}
      title={tooltip}
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ ...springSoft, delay: staggerDelay(index) }}
      whileTap={{ scale: 0.97 }}
    >
      {content}
    </motion.button>
  );
}

function openWatchedFolderMenu({
  e,
  dir,
  label,
  allFamilies,
  collections,
  collectionNames,
  listBySubfolder,
}: {
  e: React.MouseEvent;
  dir: string;
  label: string;
  allFamilies: Family[];
  collections: Record<string, string[]>;
  collectionNames: string[];
  listBySubfolder?: { checked: boolean; onToggle: () => void };
}) {
  const names = allFamilies
    .filter((f) => f.faces.some((face) => inFolder(face.path, dir)))
    .map((f) => f.name);
  openContextMenu(e, [
    {
      label: translate("menu.showInFileManager"),
      icon: <FolderOpen size={14} strokeWidth={1.5} />,
      action: () =>
        revealItemInDir(dir).catch((err) =>
          toast.error(translate("toast.couldntOpenFileManager"), String(err)),
        ),
    },
    { kind: "separator" },
    {
      label: translate("menu.collectFolder", { name: label }),
      icon: <FolderPlus size={14} strokeWidth={1.5} />,
      disabled: names.length === 0,
      action: () => void useFontStore.getState().collectFolder(dir, false),
    },
    ...(listBySubfolder
      ? [
          {
            kind: "check" as const,
            label: translate("menu.listBySubfolder"),
            checked: listBySubfolder.checked,
            closeOnClick: true,
            action: listBySubfolder.onToggle,
          },
        ]
      : []),
    ...(collectionNames.length > 0 && names.length > 0
      ? [
          { kind: "heading", label: translate("menu.addAllToCollection") } as const,
          ...collectionNames.map((name) => ({
            kind: "check" as const,
            label: name,
            checked: names.every((f) => (collections[name] ?? []).includes(f)),
            action: () =>
              void useFontStore.getState().toggleFamiliesInCollection(name, names),
          })),
        ]
      : []),
  ]);
}

function FolderTreeBranch({
  nodes,
  collapsedSubdirs,
  onToggleSubdir,
  allFamilies,
  collections,
  collectionNames,
}: {
  nodes: FolderTreeNode[];
  collapsedSubdirs: Set<string>;
  onToggleSubdir: (path: string) => void;
  allFamilies: Family[];
  collections: Record<string, string[]>;
  collectionNames: string[];
}) {
  const current = useFontStore((s) => s.nav);
  const setNav = useFontStore((s) => s.setNav);

  return (
    <div className="folder-tree-branch">
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;
        const expanded = hasChildren && !collapsedSubdirs.has(node.path);
        const active = current.kind === "folder" && current.path === node.path;

        return (
          <div key={node.path} className="folder-tree-item">
            <div
              role="button"
              tabIndex={0}
              className={`nav-row folder-tree-row ${active ? "nav-active" : ""}`}
              title={`${node.path} (${node.count})`}
              onClick={() => setNav({ kind: "folder", path: node.path })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setNav({ kind: "folder", path: node.path });
                }
              }}
              onContextMenu={(e) =>
                openWatchedFolderMenu({
                  e,
                  dir: node.path,
                  label: node.name,
                  allFamilies,
                  collections,
                  collectionNames,
                  listBySubfolder: hasChildren
                    ? { checked: expanded, onToggle: () => onToggleSubdir(node.path) }
                    : undefined,
                })
              }
            >
              {active && (
                <motion.span className="nav-pill" layoutId="nav-pill" transition={spring} />
              )}
              <span className="nav-icon">
                <Folder size={13} strokeWidth={1.5} />
              </span>
              <span className="folder-tree-name-wrap">
                <span className="nav-label">{node.name}</span>
                {hasChildren && (
                  <button
                    type="button"
                    className="folder-tree-chevron"
                    aria-label={node.name}
                    aria-expanded={expanded}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSubdir(node.path);
                    }}
                  >
                    {expanded ? (
                      <ChevronDown size={11} strokeWidth={2} />
                    ) : (
                      <ChevronRight size={11} strokeWidth={2} />
                    )}
                  </button>
                )}
              </span>
              <span className="nav-count tabular">{node.count}</span>
            </div>
            {expanded && (
              <FolderTreeBranch
                nodes={node.children}
                collapsedSubdirs={collapsedSubdirs}
                onToggleSubdir={onToggleSubdir}
                allFamilies={allFamilies}
                collections={collections}
                collectionNames={collectionNames}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function NewCollectionInput({ initial, onDone }: { initial: string; onDone: () => void }) {
  const t = useT();
  const createCollection = useFontStore((s) => s.createCollection);
  const [name, setName] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const commit = () => {
    if (name.trim()) void createCollection(name);
    onDone();
  };

  return (
    <motion.div
      className="collection-input"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
    >
      <Tag size={15} strokeWidth={1.5} />
      <input
        ref={ref}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") onDone();
        }}
        onBlur={commit}
        placeholder={t("side.collectionPlaceholder")}
        aria-label={t("side.newCollectionAria")}
        spellCheck={false}
      />
    </motion.div>
  );
}

function RenameInput({
  initial,
  onCommit,
  onCancel,
}: {
  initial: string;
  onCommit: (name: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <div className="collection-input">
      <Tag size={15} strokeWidth={1.5} />
      <input
        ref={ref}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onCommit(name);
          if (e.key === "Escape") onCancel();
        }}
        onBlur={() => onCommit(name)}
        aria-label={t("side.renameAria")}
        spellCheck={false}
      />
    </div>
  );
}

export function Sidebar() {
  const t = useT();
  const fonts = useFontStore((s) => s.fonts);
  const tags = useFontStore((s) => s.tags);
  const collections = useFontStore((s) => s.collections);
  const favorites = useFontStore((s) => s.favorites);
  const lastImported = useFontStore((s) => s.lastImported);
  const trash = useFontStore((s) => s.trash);
  const onlineEnabled = useFontStore((s) => s.settings.onlineFontsEnabled);
  const deleteCollection = useFontStore((s) => s.deleteCollection);
  const renameCollection = useFontStore((s) => s.renameCollection);
  const pendingCollectionFor = useFontStore((s) => s.pendingCollectionFor);
  const extraDirs = useFontStore((s) => s.settings.extraDirs);
  const nav = useFontStore((s) => s.nav);
  const setNav = useFontStore((s) => s.setNav);
  const search = useFontStore((s) => s.search);
  const setSearch = useFontStore((s) => s.setSearch);

  useEffect(() => {
    if (
      nav.kind === "folder" &&
      !extraDirs.some((d) => d === nav.path || inFolder(nav.path, d))
    ) {
      setNav({ kind: "library" });
    }
  }, [nav, extraDirs, setNav]);

  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [collapsedSubdirs, setCollapsedSubdirs] = useState<Set<string>>(() => new Set());
  const expandedFolderTrees = useFontStore((s) => s.expandedFolderTrees);
  const toggleSubdir = (path: string) =>
    setCollapsedSubdirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  useEffect(() => {
    if (!pendingCollectionFor) return;
    setCreating(true);
    const st = useFontStore.getState();
    if (st.collapsedSections.includes("collections")) st.toggleSection("collections");
  }, [pendingCollectionFor]);

  const sessionActivated = useFontStore((s) => s.sessionActivated);
  const recentlyUsed = useFontStore((s) => s.recentlyUsed);
  const lastRecentRef = useRef<"lastImported" | "recentlyUsed">("lastImported");
  useEffect(() => {
    if (nav.kind === "lastImported" || nav.kind === "recentlyUsed") {
      lastRecentRef.current = nav.kind;
    }
  }, [nav]);
  const lastActivatedRef = useRef<"activatedAll" | "activated" | "activatedSession">("activatedAll");
  useEffect(() => {
    if (
      nav.kind === "activatedAll" ||
      nav.kind === "activated" ||
      nav.kind === "activatedSession"
    ) {
      lastActivatedRef.current = nav.kind;
    }
  }, [nav]);
  const recentCount = new Set([...lastImported, ...recentlyUsed]).size;
  const allFamilies = [...familiesFor(fonts, tags).values()];
  const libraryCount = allFamilies.filter((f) => !isWatchedOnlyFamily(f, extraDirs)).length;
  const activatedCount = allFamilies.filter(
    (f) =>
      (f.active || f.partial) &&
      !sessionActivated.includes(f.name) &&
      isWatchedOnlyFamily(f, extraDirs),
  ).length;
  const sessionCount = allFamilies.filter((f) =>
    sessionActivated.includes(f.name),
  ).length;
  const parkedCount = allFamilies.filter(
    (f) =>
      !f.active &&
      !f.webOnly &&
      f.faces.some(
        (face) =>
          !face.active &&
          face.installable !== false &&
          !extraDirs.some((dir) => inFolder(face.path, dir)),
      ),
  ).length;
  const folderCounts = new Map(
    extraDirs.map((dir) => [
      dir,
      allFamilies.filter((f) => f.faces.some((face) => inFolder(face.path, dir))).length,
    ]),
  );
  const collapsed = useFontStore((s) => s.collapsedSections);
  const toggleSection = useFontStore((s) => s.toggleSection);
  const sidebarCollapsed = useFontStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useFontStore((s) => s.setSidebarCollapsed);
  const sidebarWidth = useFontStore((s) => s.sidebarWidth);
  const setSidebarWidth = useFontStore((s) => s.setSidebarWidth);
  const collectionNames = Object.keys(collections).sort((a, b) => a.localeCompare(b));

  const startResize = (e: React.MouseEvent) => {
    if (sidebarCollapsed || e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => setSidebarWidth(startW + (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  let i = 0;
  return (
    <motion.aside
      className={`sidebar${sidebarCollapsed ? " sidebar-rail" : ""}`}
      style={sidebarCollapsed ? undefined : { width: sidebarWidth }}
      initial={{ x: -48, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={springSoft}
    >
      {!sidebarCollapsed && (
        <div
          className="sidebar-resizer"
          role="separator"
          aria-orientation="vertical"
          onMouseDown={startResize}
          onDoubleClick={() => setSidebarWidth(244)}
        />
      )}
      {sidebarCollapsed ? (
        <button
          className="nav-row sidebar-search-rail"
          data-tour="search"
          title={t("top.searchPlaceholder")}
          aria-label={t("top.searchAria")}
          onClick={() => {
            setSidebarCollapsed(false);
            if (nav.kind !== "search") setNav({ kind: "search" });
            requestAnimationFrame(() => document.getElementById("global-search")?.focus());
          }}
        >
          <span className="nav-icon">
            <Search size={15} strokeWidth={1.5} />
          </span>
        </button>
      ) : (
        <div className="sidebar-search topbar-field" data-tour="search">
          <Search size={14} strokeWidth={1.6} className="field-icon" />
          <input
            id="global-search"
            value={search}
            onFocus={() => {
              if (nav.kind !== "search") setNav({ kind: "search" });
            }}
            onChange={(e) => {
              if (nav.kind !== "search") setNav({ kind: "search" });
              setSearch(e.target.value);
            }}
            placeholder={t("top.searchPlaceholder")}
            aria-label={t("top.searchAria")}
            spellCheck={false}
          />
          {search.length > 0 ? (
            <button
              className="search-clear"
              onClick={() => setSearch("")}
              aria-label={t("top.searchClear")}
            >
              <X size={13} strokeWidth={2} />
            </button>
          ) : (
            <kbd className="kbd nav-kbd">/</kbd>
          )}
        </div>
      )}
      <div className="sidebar-scroll">
        <div className={`sidebar-section ${collapsed.includes("browse") ? "sidebar-collapsed" : ""}`}>
          <div className="sidebar-heading sidebar-heading-row">
            <button
              className="sidebar-toggle"
              onClick={() => toggleSection("browse")}
              aria-expanded={!collapsed.includes("browse")}
            >
              <span className="sidebar-chevron">
                <ChevronDown size={12} strokeWidth={2} />
              </span>
              <span>{t("side.browse")}</span>
            </button>
          </div>
          {!collapsed.includes("browse") && (
          <>
          <NavRow
            nav={{ kind: "library" }}
            icon={<Library size={15} strokeWidth={1.5} />}
            label={t("side.library")}
            count={libraryCount}
            index={i++}
          />
          <NavRow
            nav={{ kind: "favorites" }}
            icon={<Star size={15} strokeWidth={1.5} />}
            label={t("side.favorites")}
            count={favorites.length}
            index={i++}
          />
          <NavRow
            nav={{ kind: lastRecentRef.current }}
            isActive={nav.kind === "lastImported" || nav.kind === "recentlyUsed"}
            icon={<History size={15} strokeWidth={1.5} />}
            label={t("side.recent")}
            count={recentCount}
            index={i++}
          />
          <NavRow
            nav={{ kind: lastActivatedRef.current }}
            isActive={
              nav.kind === "activatedAll" ||
              nav.kind === "activated" ||
              nav.kind === "activatedSession"
            }
            icon={<Power size={15} strokeWidth={1.5} />}
            label={t("side.activated")}
            count={activatedCount + sessionCount}
            index={i++}
          />
          {onlineEnabled && (
            <NavRow
              nav={{ kind: "online" }}
              icon={<Globe size={15} strokeWidth={1.5} />}
              label={t("side.online")}
              index={i++}
            />
          )}
          </>
          )}
        </div>

        <div className={`sidebar-section ${collapsed.includes("collections") ? "sidebar-collapsed" : ""}`}>
          <div className="sidebar-heading sidebar-heading-row">
            <button
              className="sidebar-toggle"
              onClick={() => toggleSection("collections")}
              aria-expanded={!collapsed.includes("collections")}
            >
              <span className="sidebar-chevron">
                <ChevronDown size={12} strokeWidth={2} />
              </span>
              <span>{t("side.collections")}</span>
            </button>
            <motion.button
              className="sidebar-add"
              aria-label={t("side.newCollection")}
              onClick={() => {
                if (collapsed.includes("collections")) toggleSection("collections");
                setCreating(true);
              }}
              whileTap={{ scale: 0.9 }}
            >
              <Plus size={13} strokeWidth={2} />
            </motion.button>
          </div>
          {!collapsed.includes("collections") && (
            <>
              {creating && (
                <NewCollectionInput
                  key={pendingCollectionFor?.name ?? ""}
                  initial={pendingCollectionFor?.name ?? ""}
                  onDone={() => {
                    setCreating(false);
                    useFontStore.setState({ pendingCollectionFor: null });
                  }}
                />
              )}
              {collectionNames.map((name) =>
                renaming === name ? (
                  <RenameInput
                    key={name}
                    initial={name}
                    onCommit={(next) => {
                      setRenaming(null);
                      void renameCollection(name, next);
                    }}
                    onCancel={() => setRenaming(null)}
                  />
                ) : (
                  <NavRow
                    key={name}
                    nav={{ kind: "collection", name }}
                    icon={<Tag size={15} strokeWidth={1.5} />}
                    label={name}
                    count={(collections[name] ?? []).length}
                    index={i++}
                    onContextMenu={(e) =>
                      openContextMenu(e, [
                        {
                          label: translate("menu.rename"),
                          icon: <Pencil size={14} strokeWidth={1.5} />,
                          action: () => setRenaming(name),
                        },
                        {
                          label: translate("menu.exportCollection"),
                          icon: <Download size={14} strokeWidth={1.5} />,
                          disabled: (collections[name] ?? []).length === 0,
                          action: () => void exportCollection(name),
                        },
                        {
                          label: translate("menu.exportFontList"),
                          icon: <FileText size={14} strokeWidth={1.5} />,
                          action: () => {
                            const map = familiesFor(fonts, tags);
                            const fams = (collections[name] ?? [])
                              .map((n) => map.get(n))
                              .filter((f): f is Family => Boolean(f));
                            void exportFontList(fams, name);
                          },
                        },
                        { kind: "separator" },
                        {
                          label: translate("menu.deleteCollection"),
                          icon: <Trash2 size={14} strokeWidth={1.5} />,
                          danger: true,
                          action: () => void deleteCollection(name),
                        },
                      ])
                    }
                  />
                ),
              )}
              {collectionNames.length === 0 && !creating && (
                <button className="sidebar-hint" onClick={() => setCreating(true)}>
                  {t("side.firstCollection")}
                </button>
              )}
            </>
          )}
        </div>

        {extraDirs.length > 0 && (
          <div className={`sidebar-section ${collapsed.includes("folders") ? "sidebar-collapsed" : ""}`}>
            <div className="sidebar-heading sidebar-heading-row">
              <button
                className="sidebar-toggle"
                onClick={() => toggleSection("folders")}
                aria-expanded={!collapsed.includes("folders")}
              >
                <span className="sidebar-chevron">
                  <ChevronDown size={12} strokeWidth={2} />
                </span>
                <span>{t("side.watchedFolders")}</span>
              </button>
            </div>
            {!collapsed.includes("folders") &&
              extraDirs.map((dir) => {
                const tree = buildFolderTree(allFamilies, dir);
                const treeOn = expandedFolderTrees.includes(dir);
                return (
                  <div key={dir} className="folder-tree-root">
                    <NavRow
                      nav={{ kind: "folder", path: dir }}
                      icon={<Folder size={15} strokeWidth={1.5} />}
                      label={folderLabel(dir)}
                      title={dir}
                      count={folderCounts.get(dir) ?? 0}
                      index={i++}
                      expand={
                        tree.length > 0 && !sidebarCollapsed
                          ? {
                              expanded: treeOn,
                              onToggle: () => useFontStore.getState().toggleFolderTree(dir),
                            }
                          : undefined
                      }
                      onContextMenu={(e) =>
                        openWatchedFolderMenu({
                          e,
                          dir,
                          label: folderLabel(dir),
                          allFamilies,
                          collections,
                          collectionNames,
                          listBySubfolder:
                            tree.length > 0 || treeOn
                              ? {
                                  checked: treeOn,
                                  onToggle: () => useFontStore.getState().toggleFolderTree(dir),
                                }
                              : undefined,
                        })
                      }
                    />
                    {treeOn && tree.length > 0 && !sidebarCollapsed && (
                      <FolderTreeBranch
                        nodes={tree}
                        collapsedSubdirs={collapsedSubdirs}
                        onToggleSubdir={toggleSubdir}
                        allFamilies={allFamilies}
                        collections={collections}
                        collectionNames={collectionNames}
                      />
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <div className="sidebar-footer">
        <NavRow
          nav={{ kind: "parked" }}
          icon={<PowerOff size={15} strokeWidth={1.5} />}
          label={t("side.parked")}
          count={parkedCount}
          index={i++}
        />
        <NavRow
          nav={{ kind: "trash" }}
          icon={<Trash2 size={15} strokeWidth={1.5} />}
          label={t("side.trash")}
          count={trash.length}
          index={i++}
        />

        <motion.button
          className="nav-row"
          onClick={() => useFontStore.getState().setHelpOpen(true)}
          title={t("side.shortcuts")}
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ ...springSoft, delay: staggerDelay(i++) }}
          whileTap={{ scale: 0.97 }}
        >
          <span className="nav-icon">
            <Keyboard size={15} strokeWidth={1.5} />
          </span>
          <span className="nav-label">{t("side.shortcuts")}</span>
          <kbd className="kbd nav-kbd">?</kbd>
        </motion.button>
      </div>
    </motion.aside>
  );
}
