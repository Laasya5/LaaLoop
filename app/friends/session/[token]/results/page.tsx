"use client";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  makeCollaborativeLayout,
  makeFilteredIndividualPhoto,
  pairedCaptionKey,
  photoCaptionKey,
} from "../../../layout-renderer";
import { FriendsLayout, FriendsSessionState } from "../../../types";
import { PhotoFilter, ResultTheme } from "../../../../types";
import ResultsStyleControls from "../../../../results-style-controls";
import { getPhotoFilterCss, getResultTheme } from "../../../../result-themes";
import { broadcastFriendsEvent, getSupabaseBrowserClient } from "@/lib/supabase/browser";

const layouts: { id: FriendsLayout; name: string }[] = [
  { id: "side-by-side", name: "Vertical strips" },
  { id: "alternating", name: "Alternating" },
  { id: "grid", name: "Two-column grid" },
  { id: "scrapbook", name: "Scrapbook" },
  { id: "horizontal-strip", name: "Horizontal strips" },
  { id: "custom", name: "Custom" },
];

function getCaptionItems(session: FriendsSessionState, layout: FriendsLayout) {
  const participantNames = [...session.participants]
    .sort((a, b) => a.participant_order - b.participant_order)
    .map((participant) => participant.display_name);
  if (layout === "side-by-side" || layout === "horizontal-strip") {
    return [...new Set(session.photos.map((photo) => photo.photo_index))]
      .sort((a, b) => a - b)
      .map((photoIndex) => ({
        key: pairedCaptionKey(photoIndex),
        label: `Paired Polaroid ${String(photoIndex).padStart(2, "0")}`,
        defaultValue: `${participantNames.join(" + ")}  |  ${String(photoIndex).padStart(2, "0")}`,
      }));
  }

  return [...session.photos]
    .sort((a, b) => {
      const aOrder = session.participants.find((participant) => participant.id === a.participant_id)?.participant_order ?? 0;
      const bOrder = session.participants.find((participant) => participant.id === b.participant_id)?.participant_order ?? 0;
      return aOrder - bOrder || a.photo_index - b.photo_index;
    })
    .map((photo) => ({
      key: photoCaptionKey(photo.id),
      label: `${session.participants.find((participant) => participant.id === photo.participant_id)?.display_name ?? "Photo"} · Photo ${String(photo.photo_index).padStart(2, "0")}`,
      defaultValue: `${session.participants.find((participant) => participant.id === photo.participant_id)?.display_name ?? "Photo"}  |  ${String(photo.photo_index).padStart(2, "0")}`,
    }));
}

export default function FriendsResultsPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [session, setSession] = useState<FriendsSessionState | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedLayout, setSelectedLayout] = useState<FriendsLayout>("side-by-side");
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [captionOverrides, setCaptionOverrides] = useState<Record<string, string>>({});
  const [resultTheme, setResultTheme] = useState<ResultTheme>("classic-polaroid");
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>("original");
  const [paperColor, setPaperColor] = useState("#eee8dd");
  const [frameColor, setFrameColor] = useState("#fffdf7");
  const [decoration, setDecoration] = useState(getResultTheme("classic-polaroid").decoration);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`/api/friends/sessions/${params.token}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "The results could not be loaded.");
        setSession(data.session);
        setSelectedLayout(data.session.selected_layout);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The results could not be loaded.");
      }
    };
    void load();
    const timer = window.setInterval(load, 5000);
    const client = getSupabaseBrowserClient();
    const channel = client?.channel(`friends:${params.token}`).on("broadcast", { event: "*" }, () => {
      void load();
    }).subscribe();
    return () => {
      window.clearInterval(timer);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [params.token]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await makeCollaborativeLayout(session.photos, session.participants, {
          background: paperColor,
          border: frameColor,
          theme: resultTheme,
          photoFilter,
          decoration,
          layout: selectedLayout,
          sessionName: session.session_name,
          title: titleOverride ?? session.session_name,
          captions: captionOverrides,
        });
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        setPreviewUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return url;
        });
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : "The composition could not be previewed.");
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [captionOverrides, decoration, frameColor, paperColor, photoFilter, resultTheme, selectedLayout, session, titleOverride]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const changeLayout = async (layout: FriendsLayout) => {
    setSelectedLayout(layout);
    setError("");
    try {
      const response = await fetch(`/api/friends/sessions/${params.token}/layout`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout, configuration: { ...(session?.layout_configuration ?? {}), background: paperColor, border: frameColor } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The layout could not be changed.");
      await broadcastFriendsEvent(params.token, "layout_updated", { layout });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The layout could not be changed.");
    }
  };

  const downloadComposition = async (mimeType: "image/jpeg" | "image/png") => {
    if (!session) return;
    setExporting(true);
    setError("");
    try {
      const blob = await makeCollaborativeLayout(session.photos, session.participants, {
        background: paperColor,
        border: frameColor,
        theme: resultTheme,
        photoFilter,
        decoration,
        layout: selectedLayout,
        sessionName: session.session_name,
        title: titleOverride ?? session.session_name,
        captions: captionOverrides,
      }, mimeType);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laaloop-friends-${selectedLayout}.${mimeType === "image/png" ? "png" : "jpg"}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The composition could not be downloaded.");
    } finally {
      setExporting(false);
    }
  };

  const downloadIndividualPhoto = async (photoUrl: string, photoIndex: number) => {
    try {
      const blob = await makeFilteredIndividualPhoto(photoUrl, photoFilter);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laaloop-photo-${String(photoIndex).padStart(2, "0")}.jpg`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The individual photo could not be downloaded.");
    }
  };

  const selectTheme = (theme: ResultTheme) => {
    const preset = getResultTheme(theme);
    setResultTheme(theme);
    setPaperColor({
      cream: "#eee8dd", blush: "#f1dcd5", sage: "#dfe6dc", midnight: "#292923",
      lavender: "#e5def0", sky: "#dce9ef", butter: "#f2e7c9", white: "#fffdf8",
    }[preset.background]);
    setFrameColor(theme === "darkroom" || theme === "retro-photo-studio" ? "#171717" : theme === "vintage-film" ? "#e9d8b8" : theme === "soft-romantic" ? "#f5e5e1" : "#fffdf7");
    setDecoration(preset.decoration);
    setPhotoFilter(preset.filter);
  };

  const resetThemeAndFilter = () => {
    setResultTheme("classic-polaroid");
    setPhotoFilter("original");
    setPaperColor("#eee8dd");
    setFrameColor("#fffdf7");
    setDecoration("none");
  };

  const shareComposition = async () => {
    if (!previewUrl) return;
    try {
      const response = await fetch(previewUrl);
      const blob = await response.blob();
      const file = new File([blob], "laaloop-friends.jpg", { type: blob.type });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: titleOverride || session?.session_name || "LaaLoop friends session", files: [file] });
      } else {
        await downloadComposition("image/jpeg");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The composition could not be shared.");
    }
  };

  if (!session) return <main className="friends-page"><div className="friends-loading">{error || "Loading shared results…"}</div></main>;
  return (
    <main className="friends-page">
      <nav className="friends-nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /></Link>
        <span style={{ fontSize: 12, color: "#777064" }}>{session.session_status}</span>
      </nav>
      <div className="friends-shell">
        <div className="friends-heading">
          <h1>{session.session_name || "Friends session"}</h1>
          <p>{session.participants.map((participant) => participant.display_name).join(" + ")}</p>
        </div>
        {error && <div className="friends-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}
        <div className="friends-results-grid">
          <section>
            {previewUrl
              ? <div className={`friends-result-preview-scroll${selectedLayout === "horizontal-strip" ? " friends-result-preview-scroll-horizontal" : ""}`}>
                  <button className="friends-result-preview" onClick={() => window.open(previewUrl, "_blank", "noopener,noreferrer")} title="Open full-size preview" style={{ cursor: "zoom-in", border: 0, padding: 0 }}>
                    <Image className="friends-result-preview-image" src={previewUrl} alt="Combined friends photobooth layout" width={selectedLayout === "horizontal-strip" ? 1800 : 1200} height={selectedLayout === "horizontal-strip" ? 1000 : 1800} unoptimized />
                  </button>
                </div>
              : <div className="friends-loading">Preparing your combined layout…</div>}
          </section>
          <aside className="friends-card">
            <h2>Layout</h2>
            <div className="friends-layout-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {layouts.map((layout) => (
                <button key={layout.id} className={`friends-layout-card ${selectedLayout === layout.id ? "active" : ""}`} onClick={() => changeLayout(layout.id)}>
                  {layout.name}
                </button>
              ))}
            </div>
            <ResultsStyleControls
              theme={resultTheme}
              filter={photoFilter}
              onThemeChange={selectTheme}
              onFilterChange={setPhotoFilter}
              onReset={resetThemeAndFilter}
            />
            <h2 style={{ marginTop: 20 }}>Title and captions</h2>
            <label className="friends-field">
              <span>Composition title</span>
              <input
                value={titleOverride ?? session.session_name}
                onChange={(event) => setTitleOverride(event.target.value)}
                maxLength={100}
              />
            </label>
            {getCaptionItems(session, selectedLayout).map((item) => (
              <label className="friends-field" key={item.key}>
                <span>{item.label}</span>
                <input
                  value={captionOverrides[item.key] ?? item.defaultValue}
                  onChange={(event) => setCaptionOverrides((previous) => ({
                    ...previous,
                    [item.key]: event.target.value,
                  }))}
                  maxLength={100}
                />
              </label>
            ))}
            <h2 style={{ marginTop: 20 }}>Download</h2>
            <div className="friends-result-actions">
              <button className="friends-primary" disabled={exporting || !previewUrl} onClick={() => downloadComposition("image/jpeg")}>Download JPEG</button>
              <button className="friends-primary" disabled={exporting || !previewUrl} onClick={() => downloadComposition("image/png")}>Download PNG</button>
              <button className="friends-secondary" disabled={!previewUrl} onClick={shareComposition}>Share composition</button>
            </div>
            <h2 style={{ marginTop: 20 }}>Individual photos</h2>
            <div className="friends-photos">
              {session.photos.map((photo) => (
                <button key={photo.id} className="friends-photo" type="button" onClick={() => photo.download_url && void downloadIndividualPhoto(photo.download_url, photo.photo_index)} aria-label={`Download photo ${photo.photo_index} with the selected filter`}>
                  <Image src={photo.download_url || ""} alt={`Photo ${photo.photo_index}`} width={320} height={240} unoptimized style={{ filter: getPhotoFilterCss(photoFilter) }} />
                  <span>{photo.photo_index}</span>
                </button>
              ))}
            </div>
            <button className="friends-secondary" style={{ width: "100%", marginTop: 12, height: 44 }} onClick={() => router.push("/friends/setup")}>Start new session</button>
          </aside>
        </div>
      </div>
    </main>
  );
}
