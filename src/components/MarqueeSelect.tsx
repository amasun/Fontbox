import { useEffect, useState, type RefObject } from "react";
import { useFontStore } from "../state/fontStore";

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const IGNORE_SELECTOR = [
  "button",
  "input",
  "textarea",
  "select",
  "a",
  "[role='switch']",
  "[role='tab']",
  ".pill-toggle",
  ".star-btn",
  ".collection-chip",
  ".ctx-menu",
  ".selection-bar",
  ".recent-tabs",
  ".search-bar",
  ".search-page-bar",
].join(", ");

const DRAG_THRESHOLD = 6;

export function MarqueeSelect({ containerRef }: { containerRef: RefObject<HTMLElement | null> }) {
  const [box, setBox] = useState<Rect | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let tracking = false;
    let active = false;
    let startX = 0;
    let startY = 0;
    let baseSelection: string[] = [];

    const clampRect = (x1: number, y1: number, x2: number, y2: number, bounds: DOMRect): Rect => {
      const cx1 = Math.max(bounds.left, Math.min(bounds.right, x1));
      const cy1 = Math.max(bounds.top, Math.min(bounds.bottom, y1));
      const cx2 = Math.max(bounds.left, Math.min(bounds.right, x2));
      const cy2 = Math.max(bounds.top, Math.min(bounds.bottom, y2));
      return {
        left: Math.min(cx1, cx2),
        top: Math.min(cy1, cy2),
        width: Math.abs(cx2 - cx1),
        height: Math.abs(cy2 - cy1),
      };
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || e.altKey) return;
      const st = useFontStore.getState();
      if (st.phase === "scanning" || st.nav.kind === "online" || st.nav.kind === "trash") return;
      if (st.compare || st.settingsOpen || st.helpOpen || st.aboutOpen || st.paletteOpen || st.bulkTagFor) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest(IGNORE_SELECTOR)) return;

      if (target instanceof HTMLElement) {
        const r = target.getBoundingClientRect();
        if (
          (target.offsetWidth > target.clientWidth && e.clientX >= r.left + target.clientWidth) ||
          (target.offsetHeight > target.clientHeight && e.clientY >= r.top + target.clientHeight)
        ) {
          return;
        }
      }

      tracking = true;
      active = false;
      startX = e.clientX;
      startY = e.clientY;
      baseSelection = e.shiftKey || e.metaKey || e.ctrlKey ? [...st.selection] : [];
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!tracking) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!active) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        active = true;
        window.getSelection()?.removeAllRanges();
      }
      const bounds = container.getBoundingClientRect();
      const rect = clampRect(startX, startY, e.clientX, e.clientY, bounds);
      setBox(rect);

      const right = rect.left + rect.width;
      const bottom = rect.top + rect.height;
      const hits: string[] = [];
      const cards = container.querySelectorAll<HTMLElement>("[data-family]");
      for (const el of cards) {
        const r = el.getBoundingClientRect();
        if (r.right >= rect.left && r.left <= right && r.bottom >= rect.top && r.top <= bottom) {
          const name = el.dataset.family;
          if (name) hits.push(name);
        }
      }

      const next = baseSelection.length > 0 ? [...new Set([...baseSelection, ...hits])] : hits;
      useFontStore.setState({ selection: next, selectedFamily: null });
    };

    const finish = () => {
      if (!tracking) return;
      const wasActive = active;
      tracking = false;
      active = false;
      setBox(null);
      if (wasActive) {
        const suppress = (ev: MouseEvent) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener("click", suppress, { capture: true, once: true });
        requestAnimationFrame(() => {
          window.removeEventListener("click", suppress, { capture: true });
        });
      }
    };

    container.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", finish);
    window.addEventListener("blur", finish);
    return () => {
      container.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", finish);
      window.removeEventListener("blur", finish);
    };
  }, [containerRef]);

  if (!box) return null;
  return (
    <div
      className="marquee-box"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      }}
    />
  );
}
