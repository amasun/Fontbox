import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, RotateCcw, Type } from "lucide-react";
import { useState } from "react";
import { springSnappy } from "../design/springs";
import { useLocale, useT } from "../lib/i18n";
import { getSamplePresetGroups } from "../lib/samplePresets";
import { useFontStore } from "../state/fontStore";

export function SampleInput() {
  const t = useT();
  const locale = useLocale();
  const sampleText = useFontStore((s) => s.sampleText);
  const setSampleText = useFontStore((s) => s.setSampleText);
  const previewUppercase = useFontStore((s) => s.previewUppercase);
  const setPreviewUppercase = useFontStore((s) => s.setPreviewUppercase);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const presetGroups = getSamplePresetGroups(locale);
  const isAuto = sampleText.trim().length === 0;

  return (
    <div className="sample-wrap">
      <div className="topbar-field topbar-sample">
        <Type size={13} strokeWidth={1.6} className="field-icon" />
        <input
          value={focused ? draft : isAuto ? "" : sampleText}
          onFocus={() => {
            setFocused(true);
            setDraft(isAuto ? "" : sampleText);
          }}
          onBlur={() => {
            setFocused(false);
            setDraft("");
          }}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            setSampleText(next);
          }}
          placeholder={focused ? "" : isAuto ? t("top.sampleAutoPlaceholder") : t("top.samplePlaceholder")}
          aria-label={t("top.sampleAria")}
          spellCheck={false}
        />
        {(!isAuto || (focused && draft.length > 0)) && (
          <button
            className="search-clear sample-reset"
            onClick={() => {
              setSampleText("");
              setDraft("");
            }}
            aria-label={t("top.resetSample")}
            title={t("top.resetSample")}
          >
            <RotateCcw size={12} strokeWidth={2} />
          </button>
        )}
        <button
          className={`sample-preset-btn ${presetsOpen ? "sample-preset-open" : ""}`}
          aria-label={t("top.samplePresets")}
          aria-haspopup="listbox"
          aria-expanded={presetsOpen}
          title={t("top.samplePresets")}
          onClick={() => setPresetsOpen((v) => !v)}
        >
          <ChevronDown size={13} strokeWidth={1.8} />
        </button>
        <button
          className={`case-toggle ${previewUppercase ? "case-toggle-on" : ""}`}
          aria-label={t("top.uppercase")}
          aria-pressed={previewUppercase}
          title={t("top.uppercase")}
          onClick={() => setPreviewUppercase(!previewUppercase)}
        >
          AA
        </button>
      </div>
      <AnimatePresence>
        {presetsOpen && (
          <>
            <div className="menu-backdrop" onClick={() => setPresetsOpen(false)} />
            <motion.ul
              className="sort-menu sample-menu glass-e3"
              role="listbox"
              aria-label={t("top.samplePresets")}
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.13 } }}
              transition={springSnappy}
            >
              <li className="filter-heading" role="none">
                {t("top.sampleCurrentLang")}
              </li>
              <li>
                <button
                  role="option"
                  aria-selected={isAuto}
                  className={`sort-item sample-item ${isAuto ? "sort-active" : ""}`}
                  onClick={() => {
                    setSampleText("");
                    setDraft("");
                    setPresetsOpen(false);
                  }}
                >
                  <span className="sample-item-text">{t("top.sampleAuto")}</span>
                  {isAuto && <Check size={13} strokeWidth={2} />}
                </button>
              </li>
              {presetGroups.current.map((text) => (
                <li key={text}>
                  <button
                    role="option"
                    aria-selected={sampleText === text}
                    className={`sort-item sample-item ${sampleText === text ? "sort-active" : ""}`}
                    title={text}
                    onClick={() => {
                      setSampleText(text);
                      setDraft(text);
                      setPresetsOpen(false);
                    }}
                  >
                    <span className="sample-item-text">{text}</span>
                    {sampleText === text && <Check size={13} strokeWidth={2} />}
                  </button>
                </li>
              ))}
              <li className="sort-sep" role="none" />
              <li className="filter-heading" role="none">
                {t("top.sampleOtherLangs")}
              </li>
              {presetGroups.others.map((item) => (
                <li key={item.code}>
                  <button
                    role="option"
                    aria-selected={sampleText === item.text}
                    className={`sort-item sample-item ${sampleText === item.text ? "sort-active" : ""}`}
                    title={`${item.label}: ${item.text}`}
                    onClick={() => {
                      setSampleText(item.text);
                      setDraft(item.text);
                      setPresetsOpen(false);
                    }}
                  >
                    <span className="sample-item-lang">{item.label}</span>
                    <span className="sample-item-text">{item.text}</span>
                    {sampleText === item.text && <Check size={13} strokeWidth={2} />}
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
