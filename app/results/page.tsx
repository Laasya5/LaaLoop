"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, RefreshCcw, Trash2 } from "lucide-react";
import { clearSessionResult, defaultConfig, getSessionResult, saveConfig, SessionResult } from "../session-store";
import { makeFramedPhoto, makePhotoLayout } from "../photo-export";
import { LayoutType, PhotoboothConfig, ResultTheme } from "../types";
import ResultsStyleControls from "../results-style-controls";
import { getPhotoFilterCss, getResultTheme } from "../result-themes";

const layouts: { id: LayoutType; name: string }[] = [
  { id: "polaroids", name: "Polaroids" },
  { id: "strip", name: "Photo strip" },
  { id: "grid", name: "Grid" },
  { id: "scrapbook", name: "Scrapbook" },
  { id: "contact", name: "Contact sheet" },
  { id: "custom", name: "Custom" },
];

export default function ResultsPage() {
  const router = useRouter();
  const [result] = useState<SessionResult | null>(() => getSessionResult());
  const [config, setConfig] = useState<PhotoboothConfig>(() => ({ ...defaultConfig, ...getSessionResult()?.config }));
  const [photoCaptions, setPhotoCaptions] = useState<Record<string, string>>({});
  const [downloadError, setDownloadError] = useState("");
  const [exportingLayout, setExportingLayout] = useState(false);
  const [layoutPreviewUrl, setLayoutPreviewUrl] = useState("");
  const [layoutPreviewError, setLayoutPreviewError] = useState("");
  const layoutPreviewUrlRef = useRef("");

  const captionedPhotos = useMemo(() => result
    ? result.photos.map((photo) => {
      const caption = photoCaptions[photo.id];
      return caption === undefined ? photo : { ...photo, caption: caption.trim() || undefined };
    })
    : [], [photoCaptions, result]);

  const updateConfig = (patch: Partial<PhotoboothConfig>) => {
    setConfig((current) => ({ ...current, ...patch }));
  };

  const selectTheme = (theme: ResultTheme) => {
    const preset = getResultTheme(theme);
    updateConfig({
      resultTheme: theme,
      frame: preset.frame,
      layoutBackground: preset.background,
      decoration: preset.decoration,
      photoFilter: preset.filter,
    });
  };

  const resetThemeAndFilter = () => {
    const preset = getResultTheme("classic-polaroid");
    updateConfig({
      resultTheme: preset.id,
      frame: preset.frame,
      layoutBackground: preset.background,
      decoration: preset.decoration,
      photoFilter: "original",
    });
  };

  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await makePhotoLayout(captionedPhotos, config);
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        const previousUrl = layoutPreviewUrlRef.current;
        layoutPreviewUrlRef.current = url;
        setLayoutPreviewUrl(url);
        setLayoutPreviewError("");
        if (previousUrl) URL.revokeObjectURL(previousUrl);
      } catch (caught) {
        if (!cancelled) {
          setLayoutPreviewError(caught instanceof Error ? caught.message : "The download preview could not be prepared.");
        }
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [captionedPhotos, config, result]);

  useEffect(() => () => {
    if (layoutPreviewUrlRef.current) URL.revokeObjectURL(layoutPreviewUrlRef.current);
  }, []);

  const downloadPhoto = async (photoIndex: number) => {
    if (!result) return;
    try {
      const photoBlob = await makeFramedPhoto(captionedPhotos[photoIndex], config, photoIndex);
      const url = URL.createObjectURL(photoBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laaloop-photo-${String(photoIndex + 1).padStart(2, "0")}.jpg`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDownloadError("");
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : "The photo could not be downloaded.");
    }
  };

  const downloadLayout = async () => {
    if (!result) return;
    setExportingLayout(true);
    setDownloadError("");
    try {
      const blob = await makePhotoLayout(captionedPhotos, config);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laaloop-${config.layout}-layout.jpg`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : "The photo layout could not be downloaded.");
    } finally {
      setExportingLayout(false);
    }
  };

  const retake = () => {
    if (!result) return;
    clearSessionResult();
    saveConfig(config);
    router.push(`/studio/record/${crypto.randomUUID()}`);
  };

  if (!result) {
    return (
      <main className="results-page" style={{ display: "grid", placeItems: "center" }}>
        <div style={{ textAlign: "center" }}>
          <h1 style={{ fontFamily: "Georgia, serif" }}>No session yet</h1>
          <Link href="/studio" className="download-button" style={{ width: 220 }}>Open photobooth</Link>
        </div>
      </main>
    );
  }

  const extension = result.mimeType.includes("mp4") ? "mp4" : "webm";
  return (
    <main className="results-page">
      <nav className="studio-nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} priority /></Link>
        <Link href="/studio" onClick={() => saveConfig(config)} style={{ color: "var(--ink)", fontSize: 13 }}>New session</Link>
      </nav>
      <div className="results-grid">
        <section>
          <section className="results-composition-card">
            <div className="results-composition-heading">
              <div>
                <h2>Your finished photo layout</h2>
                <p>Changes appear here and in the downloaded image.</p>
              </div>
              <span>{config.layout.replace("-", " ")}</span>
            </div>
            {layoutPreviewUrl
              ? <Image className="results-composition-preview" src={layoutPreviewUrl} alt={`Live preview of your ${config.layout} photo layout`} width={1200} height={900} unoptimized />
              : <div className="layout-preview-loading">{layoutPreviewError || "Preparing preview…"}</div>}
            {layoutPreviewError && <p role="alert" className="error-banner">{layoutPreviewError}</p>}
            <button className="download-button" onClick={() => void downloadLayout()} disabled={exportingLayout || !layoutPreviewUrl}>
              <Download size={17} /> {exportingLayout ? "Preparing download…" : "Download photo layout"}
            </button>
          </section>
          <div className="result-video-card">
            <video src={result.videoUrl} controls autoPlay playsInline />
          </div>
          <p className="results-video-note">Your recorded video stays original; photo themes and filters apply to the photo layout.</p>
          <a className="download-button result-video-download" href={result.videoUrl} download={`laaloop-session.${extension}`}>
            <Download size={17} /> Download video
          </a>
        </section>

        <aside className="results-panel">
          <h1>{config.title || "Your moment."}</h1>
          <p className="results-summary">{result.photos.length} captured photos · {result.duration}s video</p>

          <section className="result-photo-section">
            <h2>Captured photos</h2>
            <p className="photo-caption-help">Write a caption for each photo. Leave it blank to use the session title.</p>
            <div className="photo-grid">
              {result.photos.map((photo, index) => (
                <div className="photo-item" key={photo.id}>
                  <button className="photo-card" onClick={() => void downloadPhoto(index)} title="Download photo" style={{ cursor: "pointer" }}>
                    <Image src={photo.dataUrl} alt={`Download photo ${index + 1}`} width={320} height={240} unoptimized style={{ filter: getPhotoFilterCss(config.photoFilter) }} />
                  </button>
                  <label className="control photo-caption-control">Caption {index + 1}
                    <input
                      value={photoCaptions[photo.id] ?? ""}
                      onChange={(event) => setPhotoCaptions((current) => ({ ...current, [photo.id]: event.target.value }))}
                      placeholder={config.title || `Memory ${String(index + 1).padStart(2, "0")}`}
                      aria-label={`Caption for photo ${index + 1}`}
                      maxLength={48}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section className="result-photo-section">
            <h2>Choose a photo layout</h2>
            <div className="layout-grid">
              {layouts.map((layout) => (
                <button key={layout.id} className={`layout-option ${config.layout === layout.id ? "active" : ""}`} onClick={() => updateConfig({ layout: layout.id })}>
                  <span className={`layout-icon layout-icon-${layout.id}`} aria-hidden="true">
                    <i /><i /><i /><i />
                    {layout.id === "custom" && <b />}
                  </span>
                  {layout.name}
                </button>
              ))}
            </div>
          </section>

          <ResultsStyleControls
            theme={config.resultTheme}
            filter={config.photoFilter}
            onThemeChange={selectTheme}
            onFilterChange={(photoFilter) => updateConfig({ photoFilter })}
            onReset={resetThemeAndFilter}
          />

          <section className="result-photo-section">
            <h2>Fine-tune your layout</h2>
            <label className="control">Photo frame
              <select value={config.frame} onChange={(e) => updateConfig({ frame: e.target.value as PhotoboothConfig["frame"] })}>
                <option value="polaroid">Polaroid</option><option value="white">White border</option><option value="black">Black border</option><option value="vintage">Vintage</option><option value="borderless">Borderless</option>
              </select>
            </label>
            <div className="control-row">
              <label className="control">Paper color
                <select value={config.layoutBackground} onChange={(e) => updateConfig({ layoutBackground: e.target.value as PhotoboothConfig["layoutBackground"] })}>
                  <option value="cream">Warm cream</option><option value="blush">Soft blush</option><option value="sage">Sage</option><option value="midnight">Midnight</option>
                  <option value="lavender">Lavender</option><option value="sky">Sky blue</option><option value="butter">Butter</option><option value="white">White</option>
                </select>
              </label>
              <label className="control">Decoration
                <select value={config.decoration} onChange={(e) => updateConfig({ decoration: e.target.value as PhotoboothConfig["decoration"] })}>
                  <option value="none">None</option><option value="sparkles">Sparkles</option><option value="stars">Stars</option><option value="hearts">Hearts</option>
                  <option value="confetti">Confetti</option><option value="flowers">Flowers</option><option value="washi">Washi tape</option><option value="doodles">Doodles</option>
                </select>
              </label>
            </div>
            <label className="control">Session title · default photo caption
              <input value={config.title} onChange={(e) => updateConfig({ title: e.target.value })} maxLength={48} />
            </label>
            <label className="control">Photo size · {config.photoSize}%
              <input type="range" min="16" max="32" value={config.photoSize} onChange={(e) => updateConfig({ photoSize: Number(e.target.value) })} />
            </label>
            <label className="control">Shadow · {config.shadow}%
              <input type="range" min="0" max="80" value={config.shadow} onChange={(e) => updateConfig({ shadow: Number(e.target.value) })} />
            </label>
            <label className="checkbox-control">
              <input type="checkbox" checked={config.timestamp} onChange={(e) => updateConfig({ timestamp: e.target.checked })} />
              Add timestamps
            </label>
          </section>

          {downloadError && <p role="alert" className="error-banner">{downloadError}</p>}

          <div className="download-row">
            <button className="secondary-button" onClick={retake}><RefreshCcw size={17} /> Retake session</button>
            <button className="secondary-button" onClick={() => { clearSessionResult(); router.push("/studio"); }}><Trash2 size={17} /> Clear session</button>
          </div>
        </aside>
      </div>
    </main>
  );
}
