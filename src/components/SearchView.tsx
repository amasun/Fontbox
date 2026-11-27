import { Search, SearchX } from "lucide-react";
import { motion } from "motion/react";
import { spring } from "../design/springs";
import { useT } from "../lib/i18n";
import { familiesFor, useFontStore, type Family } from "../state/fontStore";
import { CardView } from "./CardView";
import { FontGrid } from "./FontGrid";
import { TileGrid } from "./TileGrid";
import { FontList } from "./FontList";
import { WaterfallView } from "./WaterfallView";

export function SearchView({ families }: { families: Family[] }) {
  const t = useT();
  const search = useFontStore((s) => s.search);
  const viewMode = useFontStore((s) => s.viewMode);
  const fonts = useFontStore((s) => s.fonts);
  const tags = useFontStore((s) => s.tags);
  const classFilter = useFontStore((s) => s.classFilter);
  const scriptFilter = useFontStore((s) => s.scriptFilter);
  const formatFilter = useFontStore((s) => s.formatFilter);
  const featureFilter = useFontStore((s) => s.featureFilter);
  const sourceFilter = useFontStore((s) => s.sourceFilter);
  const charFilter = useFontStore((s) => s.charFilter);
  const variableOnly = useFontStore((s) => s.variableOnly);
  const toggleableOnly = useFontStore((s) => s.toggleableOnly);

  const hasFilters =
    classFilter.length > 0 ||
    scriptFilter.length > 0 ||
    formatFilter.length > 0 ||
    featureFilter.length > 0 ||
    sourceFilter !== "all" ||
    charFilter.length > 0 ||
    variableOnly ||
    toggleableOnly;
  const active = search.trim().length > 0 || hasFilters;
  const totalFamilies = familiesFor(fonts, tags).size;

  if (!active) {
    return (
      <motion.div
        className="empty-state search-page-empty"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring}
      >
        <span className="empty-tile">
          <Search size={24} strokeWidth={1.5} />
        </span>
        <h2>{t("search.idleTitle")}</h2>
        <p>{t("search.idleBody", { count: totalFamilies })}</p>
      </motion.div>
    );
  }

  if (families.length === 0) {
    return (
      <motion.div
        className="empty-state search-page-empty"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring}
      >
        <span className="empty-tile">
          <SearchX size={24} strokeWidth={1.5} />
        </span>
        <h2>{t("empty.search.title")}</h2>
        <p>{t("empty.search.body")}</p>
      </motion.div>
    );
  }

  if (viewMode === "waterfall") return <WaterfallView families={families} />;
  if (viewMode === "cards") return <CardView families={families} />;
  if (viewMode === "tiles") return <TileGrid families={families} />;
  return viewMode === "grid" ? (
    <FontGrid families={families} />
  ) : (
    <FontList families={families} />
  );
}
