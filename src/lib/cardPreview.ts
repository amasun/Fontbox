import { convertFileSrc } from "@tauri-apps/api/core";
import { useEffect, useState, type RefObject } from "react";
import { ipc } from "./ipc";
import { createCardQueue } from "./cardQueue";

export function cardFontName(id: string): string {
  return `zfm-card-${id}`;
}

export function communityCardFontName(id: string): string {
  return `zfm-comm-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

const queue = createCardQueue(async (id) => {
  const bytes = await ipc.onlineCardPreview(id);
  const face = new FontFace(cardFontName(id), bytes);
  await face.load();
  document.fonts.add(face);
}, 4);

const communityQueue = createCardQueue(async (id) => {
  const bytes = await ipc.communityCardPreview(id);
  const face = new FontFace(communityCardFontName(id), bytes);
  await face.load();
  document.fonts.add(face);
}, 4);

const loadedSlicePaths = new Set<string>();

const communitySliceQueue = createCardQueue(async (key) => {
  const sep = key.indexOf("\0");
  const id = sep === -1 ? key : key.slice(0, sep);
  const text = sep === -1 ? "" : key.slice(sep + 1);
  const slices = await ipc.communityCardSlices(id, text);
  const familyName = communityCardFontName(id);
  await Promise.all(
    slices.map(async (s) => {
      if (loadedSlicePaths.has(s.path)) return;
      const face = new FontFace(familyName, `url("${convertFileSrc(s.path)}")`, {
        unicodeRange: s.unicodeRange,
      });
      await face.load();
      document.fonts.add(face);
      loadedSlicePaths.add(s.path);
    }),
  );
}, 4);

export type CardPreview = "pending" | "loaded" | "failed";

function useQueuedCardPreview(
  targetQueue: ReturnType<typeof createCardQueue>,
  id: string,
  ref: RefObject<Element | null>,
  enabled: boolean,
): CardPreview {
  const [, bump] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let leave: (() => void) | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        if (visible && !leave) leave = targetQueue.want(id, () => bump((n) => n + 1));
        if (!visible && leave) {
          leave();
          leave = null;
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      leave?.();
    };
  }, [targetQueue, id, ref, enabled]);

  if (!enabled) return "failed";
  const state = targetQueue.state(id);
  return state === "loaded" ? "loaded" : state === "failed" ? "failed" : "pending";
}

export function useCardPreview(id: string, ref: RefObject<Element | null>, enabled: boolean): CardPreview {
  return useQueuedCardPreview(queue, id, ref, enabled);
}

export function useCommunityCardPreview(id: string, ref: RefObject<Element | null>, enabled: boolean): CardPreview {
  return useQueuedCardPreview(communityQueue, id, ref, enabled);
}

export function useCommunitySlicePreview(
  id: string,
  text: string,
  ref: RefObject<Element | null>,
  enabled: boolean,
): CardPreview {
  return useQueuedCardPreview(communitySliceQueue, `${id}\0${text}`, ref, enabled);
}
