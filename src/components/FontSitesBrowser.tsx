import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, Search, X } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import {
  FONT_SITES,
  FONT_SITE_CATEGORIES,
  filterFontSites,
  type FontSiteCategory,
} from "../lib/fontSites";
import { useLocale, useT, type TKey } from "../lib/i18n";

export function FontSitesBrowser() {
  const t = useT();
  const locale = useLocale();
  const isZh = locale === "zh-CN" || locale === "zh-TW";

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"" | FontSiteCategory>("");

  const visible = useMemo(
    () => filterFontSites(FONT_SITES, query, category),
    [query, category],
  );

  return (
    <div className="online-view">
      <div className="online-bar">
        <div className="online-search">
          <Search size={14} strokeWidth={1.5} className="online-search-icon" />
          <input
            className="online-search-input"
            type="text"
            value={query}
            placeholder={t("sites.searchPlaceholder")}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("sites.searchPlaceholder")}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery("")}
              aria-label={t("top.searchClear")}
            >
              <X size={12} strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="online-chips">
          <button
            type="button"
            className={`online-chip ${category === "" ? "online-chip-on" : ""}`}
            onClick={() => setCategory("")}
          >
            {t("sites.allCategories")}
          </button>
          {FONT_SITE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`online-chip ${category === c ? "online-chip-on" : ""}`}
              onClick={() => setCategory(category === c ? "" : c)}
            >
              {t(`sites.cat.${c}` as TKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="online-meta">
        <span className="tabular">
          {t("online.showing", { shown: visible.length, total: FONT_SITES.length })}
        </span>
        <span className="online-hosts">{t("sites.hint")}</span>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state" style={{ paddingTop: 48 }}>
          <h2>{t("online.noMatchTitle")}</h2>
          <p>{t("online.noMatchBody")}</p>
        </div>
      ) : (
        <div className="fb-sites-scroll">
          <div className="fb-sites-grid">
            {visible.map((site) => {
              const displayName = isZh ? site.name : site.enName ?? site.name;
              const desc = isZh ? site.desc.zh : site.desc.en;
              const tags = isZh ? site.tags.zh : site.tags.en;
              return (
                <button
                  key={site.id}
                  type="button"
                  className="fb-site-card"
                  onClick={() => void openUrl(site.url)}
                  aria-label={t("sites.openAria", { name: displayName })}
                  title={site.url}
                >
                  <div className="fb-site-head">
                    <span
                      className="fb-site-badge"
                      style={{ "--site-accent": site.accent } as CSSProperties}
                      aria-hidden="true"
                    >
                      {site.monogram}
                    </span>
                    <div className="fb-site-title-wrap">
                      <span className="fb-site-name">{displayName}</span>
                      <span className="fb-site-host detail-mono">{site.host}</span>
                    </div>
                    <ExternalLink size={13} strokeWidth={1.6} className="fb-site-ext" />
                  </div>
                  <p className="fb-site-desc">{desc}</p>
                  <div className="fb-site-tags">
                    {tags.map((tag) => (
                      <span key={tag} className="fb-site-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
