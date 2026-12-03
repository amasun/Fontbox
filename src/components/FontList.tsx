import { convertFileSrc } from "@tauri-apps/api/core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { PillToggle } from "../design/primitives/PillToggle";
import { formatBytes } from "../lib/fontLoader";
import { useFontStore, type Family } from "../state/fontStore";
import { DuplicateBadge, FormatBadge, SourceBadge } from "./FamilyCard";
import { buildFamilyMenu } from "../lib/menus";
import { openContextMenu } from "../design/primitives/ContextMenu";
import { useT } from "../lib/i18n";

export function FontList({ families }: { families: Family[] }) {
  const t = useT();
  const parentRef = useRef<HTMLDivElement>(null);
  const setFamilyActive = useFontStore((s) => s.setFamilyActive);
  const activateFamilySession = useFontStore((s) => s.activateFamilySession);
  const sessionActivated = useFontStore((s) => s.sessionActivated);
  const selectWith = useFontStore((s) => s.selectWith);
  const selection = useFontStore((s) => s.selection);

  const virtualizer = useVirtualizer({
    count: families.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 20,
    getItemKey: (i) => families[i].name,
  });

  const selectedFamily = useFontStore((s) => s.selectedFamily);
  const covers = useFontStore((s) => s.covers);
  useEffect(() => {
    if (!selectedFamily) return;
    const idx = families.findIndex((f) => f.name === selectedFamily);
    if (idx >= 0) virtualizer.scrollToIndex(idx, { align: "auto" });
  }, [selectedFamily]);

  return (
    <div className="list-wrap">
      <div className="list-header">
        <span>{t("list.family")}</span>
        <span className="col-styles">{t("list.styles")}</span>
        <span className="col-format">{t("list.format")}</span>
        <span className="col-size">{t("list.size")}</span>
        <span className="col-status">{t("list.active")}</span>
      </div>
      <div ref={parentRef} className="list-scroll">
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((item) => {
            const fam = families[item.index];
            return (
              <div
                key={item.key}
                role="button"
                tabIndex={0}
                data-family={fam.name}
                className={`list-row ${
                  selection.includes(fam.name) ? "row-selected" : ""
                }`}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: 40,
                  transform: `translateY(${item.start}px)`,
                }}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                    e.preventDefault();
                    const st = useFontStore.getState();
                    if (st.comparePicking) st.togglePick(fam.name);
                    else selectWith(fam.name, "single", st.visibleOrder);
                  }
                }}
                onClick={(e) => {
                  const st = useFontStore.getState();

                  if (st.comparePicking) {
                    st.togglePick(fam.name);
                    return;
                  }
                  if (e.shiftKey || e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    if (e.shiftKey) window.getSelection()?.removeAllRanges();
                  }
                  const mode =
                    e.ctrlKey || e.metaKey ? "toggle" : e.shiftKey ? "range" : "single";
                  selectWith(fam.name, mode, st.visibleOrder);
                }}
                onContextMenu={(e) => openContextMenu(e, buildFamilyMenu(fam))}
              >
                <span className="row-name">
                  {covers[fam.name] && (
                    <img
                      className="row-cover-thumb"
                      src={convertFileSrc(covers[fam.name])}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                  )}
                  {fam.name}
                  <DuplicateBadge family={fam} />
                  <SourceBadge family={fam} />
                </span>
                <span className="col-styles tabular">{fam.styleCount}</span>
                <span className="col-format">
                  <FormatBadge formats={fam.formats} isVariable={fam.isVariable} max={2} />
                </span>
                <span className="col-size tabular">{formatBytes(fam.totalSize)}</span>
                <span className="col-status">
                  <PillToggle
                    on={fam.active}
                    mixed={fam.partial}
                    disabled={!fam.deactivatable}
                    variant={sessionActivated.includes(fam.name) ? "session" : "default"}
                    onChange={(on, e) => {
                      if (on && (e.metaKey || e.ctrlKey)) void activateFamilySession(fam.name);
                      else void setFamilyActive(fam.name, on);
                    }}
                    label={t(fam.active ? "card.deactivate" : "card.activate", { name: fam.name })}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
