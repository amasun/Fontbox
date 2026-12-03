import { useVirtualizer } from "@tanstack/react-virtual";
import { Lock, Star } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PillToggle } from "../design/primitives/PillToggle";
import { openContextMenu } from "../design/primitives/ContextMenu";
import { previewText } from "../lib/familyState";
import { useFontCss } from "../lib/fontLoader";
import { useLocale, useT } from "../lib/i18n";
import { buildFamilyMenu, buildSelectionMenu } from "../lib/menus";
import { playStar } from "../lib/sound";
import { SIZES, useFontStore, type Family } from "../state/fontStore";
import { DuplicateBadge, FormatBadge, SourceBadge } from "./FamilyCard";

const MIN_TILE = 240;
const GAP = 12;
const PAD = 34;

const FontTile = memo(function FontTile({
  family,
  previewSize,
}: {
  family: Family;
  previewSize: number;
}) {
  const t = useT();
  const locale = useLocale();
  const sampleText = useFontStore((s) => s.sampleText);
  const previewUppercase = useFontStore((s) => s.previewUppercase);
  const selected = useFontStore((s) => s.selection.includes(family.name));
  const favorite = useFontStore((s) => s.favorites.includes(family.name));
  const isSession = useFontStore((s) => s.sessionActivated.includes(family.name));
  const selectWith = useFontStore((s) => s.selectWith);
  const toggleFavorite = useFontStore((s) => s.toggleFavorite);
  const setFamilyActive = useFontStore((s) => s.setFamilyActive);
  const activateFamilySession = useFontStore((s) => s.activateFamilySession);

  const lead = family.faces.find((f) => f.style === "Regular") ?? family.faces[0];
  const { fontFamily, failed } = useFontCss(lead);
  const text = previewText(sampleText, family.name, previewUppercase, family.scripts, locale);

  return (
    <article
      className={`family-card font-tile ${selected ? "card-selected" : ""}`}
      data-family={family.name}
      tabIndex={0}
      role="button"
      aria-label={family.name}
      onClick={(e) => {
        if (e.shiftKey || e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (e.shiftKey) window.getSelection()?.removeAllRanges();
        }
        const mode = e.shiftKey ? "range" : e.metaKey || e.ctrlKey ? "toggle" : "single";
        selectWith(family.name, mode, useFontStore.getState().visibleOrder);
      }}
      onContextMenu={(e) => {
        const sel = useFontStore.getState().selection;
        openContextMenu(
          e,
          sel.includes(family.name) && sel.length > 1
            ? buildSelectionMenu(sel)
            : buildFamilyMenu(family),
        );
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.target !== e.currentTarget) return;
        e.preventDefault();
        selectWith(family.name, "single", useFontStore.getState().visibleOrder);
      }}
    >
      <header className="card-head">
        <span className="card-name">{family.name}</span>
        <FormatBadge formats={family.formats} isVariable={family.isVariable} />
        <span className="card-spacer" />
        <DuplicateBadge family={family} />
        <button
          className={`star-btn ${favorite ? "star-on" : ""}`}
          aria-label={t(favorite ? "card.unfavorite" : "card.favorite", { name: family.name })}
          aria-pressed={favorite}
          onClick={(e) => {
            e.stopPropagation();
            playStar(!favorite);
            void toggleFavorite(family.name);
          }}
        >
          <Star size={14} strokeWidth={1.5} />
        </button>
        {family.deactivatable ? (
          <PillToggle
            on={family.active}
            mixed={family.partial}
            variant={isSession ? "session" : "default"}
            onChange={(on, e) => {
              if (on && (e.metaKey || e.ctrlKey)) void activateFamilySession(family.name);
              else void setFamilyActive(family.name, on);
            }}
            label={t(family.active ? "card.deactivate" : "card.activate", { name: family.name })}
          />
        ) : family.webOnly ? (
          <span className="face-web" title={t("style.webOnlyHint")}>
            {t("style.webOnly")}
          </span>
        ) : (
          <span className="card-os-lock" title={t("card.osManaged")} aria-label={t("card.osManaged")}>
            <Lock size={11} strokeWidth={1.75} />
            {t("card.osManagedShort")}
          </span>
        )}
      </header>
      <div
        className="online-card-preview"
        style={{ fontSize: previewSize, height: Math.round(previewSize * 1.35) }}
        aria-hidden="true"
      >
        {fontFamily ? (
          <span
            className="online-card-text"
            style={{
              fontFamily,
              fontStyle: lead.italic ? "italic" : "normal",
            }}
          >
            {text}
          </span>
        ) : failed ? (
          <span className="online-card-none">{t("card.previewUnavailable")}</span>
        ) : (
          <span className="skeleton preview-skeleton" />
        )}
      </div>
      <div className="online-card-meta">
        <span className="tabular">{t("card.stylesCount", { count: family.styleCount })}</span>
        <span>· {family.formats.join(" · ").toUpperCase()}</span>
        <SourceBadge family={family} />
      </div>
    </article>
  );
});

export function TileGrid({ families }: { families: Family[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  const sizeIndex = useFontStore((s) => s.sizeIndex);
  const selectedFamily = useFontStore((s) => s.selectedFamily);

  useLayoutEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const updateCols = () => {
      const inner = Math.max(MIN_TILE, el.clientWidth - PAD);
      const next = Math.max(1, Math.floor((inner + GAP) / (MIN_TILE + GAP)));
      setCols((prev) => (prev === next ? prev : next));
    };
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const previewSize = Math.min(SIZES[sizeIndex], 32);
  const rowHeight = Math.round(previewSize * 1.35) + 108;
  const rows = Math.ceil(families.length / cols);

  const virtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 3,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [rowHeight, cols, virtualizer]);

  useEffect(() => {
    if (!selectedFamily) return;
    const idx = families.findIndex((f) => f.name === selectedFamily);
    if (idx >= 0) virtualizer.scrollToIndex(Math.floor(idx / cols), { align: "auto" });
  }, [selectedFamily, families, cols, virtualizer]);

  return (
    <div ref={parentRef} className="font-tile-scroll">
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
              height: rowHeight - GAP,
              transform: `translateY(${row.start}px)`,
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {families.slice(row.index * cols, row.index * cols + cols).map((family) => (
              <FontTile key={family.name} family={family} previewSize={previewSize} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
