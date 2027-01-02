"use client";

import { RotateCcw } from "lucide-react";
import { PhotoFilter, ResultTheme } from "./types";
import { getPhotoFilterCss, resultFilters, resultThemes } from "./result-themes";

interface ResultsStyleControlsProps {
  theme: ResultTheme;
  filter: PhotoFilter;
  onThemeChange: (theme: ResultTheme) => void;
  onFilterChange: (filter: PhotoFilter) => void;
  onReset: () => void;
}

export default function ResultsStyleControls({
  theme,
  filter,
  onThemeChange,
  onFilterChange,
  onReset,
}: ResultsStyleControlsProps) {
  return (
    <section className="results-style-editor" aria-label="Photo themes and filters">
      <div className="results-style-heading">
        <div>
          <h2>Make it yours</h2>
          <p>Preview styles instantly. Your originals stay untouched.</p>
        </div>
        <button className="results-reset-button" type="button" onClick={onReset}>
          <RotateCcw size={14} /> Original
        </button>
      </div>

      <h3>Choose a theme</h3>
      <div className="results-theme-grid">
        {resultThemes.map((item) => (
          <button
            key={item.id}
            className={`results-theme-option${theme === item.id ? " selected" : ""}`}
            type="button"
            aria-pressed={theme === item.id}
            title={item.description}
            onClick={() => onThemeChange(item.id)}
          >
            <span className="results-theme-thumb" style={{ background: item.swatch }}>
              <span className="results-theme-mini-frame"><i /></span>
            </span>
            <span className="results-theme-name">{item.name}</span>
          </button>
        ))}
      </div>

      <h3>Photo filter</h3>
      <div className="results-filter-grid">
        {resultFilters.map((item) => (
          <button
            key={item.id}
            className={`results-filter-option${filter === item.id ? " selected" : ""}`}
            type="button"
            aria-pressed={filter === item.id}
            title={item.description}
            onClick={() => onFilterChange(item.id)}
          >
            <span className="results-filter-thumb" style={{ filter: getPhotoFilterCss(item.id) }}>
              <i />
              <b />
            </span>
            <span>{item.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
