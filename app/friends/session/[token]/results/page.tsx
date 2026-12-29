"use client";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  makeCollaborativeLayout,
  pairedCaptionKey,
  photoCaptionKey,
} from "../../../layout-renderer";
import { getPhotoFilterCss } from "../../../../photo-export";
import { FriendsLayout, FriendsSessionState } from "../../../types";
import { PhotoDecoration, PhotoFilter } from "../../../../types";
import { broadcastFriendsEvent, getSupabaseBrowserClient } from "@/lib/supabase/browser";

const layouts: { id: FriendsLayout; name: string }[] = [
  { id: "side-by-side", name: "Vertical strips" },
  { id: "alternating", name: "Alternating" },
  { id: "grid", name: "Two-column grid" },
  { id: "scrapbook", name: "Scrapbook" },
  { id: "horizontal-strip", name: "Horizontal strips" },
  { id: "custom", name: "Custom" },
];

const photoFilters: { id: PhotoFilter; name: string }[] = [
  { id: "color", name: "Full color" },
  { id: "black-and-white", name: "Black & white" },
  { id: "warm", name: "Warm vintage" },
];

const decorations: { id: PhotoDecoration; name: string }[] = [
  { id: "none", name: "None" },
  { id: "hearts", name: "Hearts" },
  { id: "stars", name: "Stars" },
  { id: "sparkles", name: "Sparkles" },
  { id: "flowers", name: "Flowers" },
  { id: "confetti", name: "Confetti" },
  { id: "washi", name: "Washi tape" },
  { id: "doodles", name: "Doodles" },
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
  const customizationInitializedForToken = useRef<string | null>(null);
  const [session, setSession] = useState<FriendsSessionState | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedLayout, setSelectedLayout] = useState<FriendsLayout>("side-by-side");
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [captionOverrides, setCaptionOverrides] = useState<Record<string, string>>({});
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>("color");
  const [decoration, setDecoration] = useState<PhotoDecoration>("none");
  const [paperColor, setPaperColor] = useState("#eee8dd");
  const [frameColor, setFrameColor] = useState("#fffdf7");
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
        if (customizationInitializedForToken.current !== params.token) {
          const configuration = data.session.layout_configuration;
          if (typeof configuration?.background === "string") setPaperColor(configuration.background);
          if (typeof configuration?.border === "string") setFrameColor(configuration.border);
          customizationInitializedForToken.current = params.token;
        }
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
  }, [captionOverrides, decoration, frameColor, paperColor, photoFilter, selectedLayout, session, titleOverride]);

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
        body: JSON.stringify({ layout, configuration: session?.layout_configuration ?? {} }),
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
            <h2 style={{ marginTop: 20 }}>Customize photo look, title and captions</h2>
            <label className="friends-field">
              <span>Photo color</span>
              <select value={photoFilter} onChange={(event) => setPhotoFilter(event.target.value as PhotoFilter)}>
                {photoFilters.map((filter) => <option key={filter.id} value={filter.id}>{filter.name}</option>)}
              </select>
            </label>
            <label className="friends-field">
              <span>Photo frame</span>
              <select value={frameColor} onChange={(event) => setFrameColor(event.target.value)}>
                <option value="#fffdf7">Classic white</option>
                <option value="#f2e7c9">Warm cream</option>
                <option value="#f1dcd5">Blush</option>
                <option value="#292923">Midnight</option>
              </select>
            </label>
            <label className="friends-field">
              <span>Paper color</span>
              <select value={paperColor} onChange={(event) => setPaperColor(event.target.value)}>
                <option value="#eee8dd">Warm cream</option>
                <option value="#fffdf8">White</option>
                <option value="#f1dcd5">Blush</option>
                <option value="#dfe6dc">Sage</option>
                <option value="#e5def0">Lavender</option>
                <option value="#dce9ef">Sky blue</option>
                <option value="#f2e7c9">Butter</option>
                <option value="#292923">Midnight</option>
              </select>
            </label>
            <label className="friends-field">
              <span>Decorate the border</span>
              <select value={decoration} onChange={(event) => setDecoration(event.target.value as PhotoDecoration)}>
                {decorations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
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
                <a key={photo.id} className="friends-photo" href={photo.download_url} download={`laaloop-photo-${photo.photo_index}.jpg`} style={{ color: "inherit", textDecoration: "none" }}>
                  <Image src={photo.download_url || ""} alt={`Photo ${photo.photo_index}`} width={320} height={240} unoptimized style={{ filter: getPhotoFilterCss(photoFilter) }} />
                  <span>{photo.photo_index}</span>
                </a>
              ))}
            </div>
            <button className="friends-secondary" style={{ width: "100%", marginTop: 12, height: 44 }} onClick={() => router.push("/friends/setup")}>Start new session</button>
          </aside>
        </div>
      </div>
    </main>
  );
}
