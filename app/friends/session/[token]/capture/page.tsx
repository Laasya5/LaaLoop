"use client";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FriendsSessionState } from "../../../types";
import PoseReferenceGallery from "../../../pose-reference-gallery";
import { broadcastFriendsEvent, getSupabaseBrowserClient } from "@/lib/supabase/browser";

interface LocalPhoto {
  id: string;
  dataUrl: string;
  captureTimestamp: string;
}

export default function FriendsCapturePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [session, setSession] = useState<FriendsSessionState | null>(null);
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cameraState, setCameraState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);

  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/friends/sessions/${params.token}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "The session could not be loaded.");
        if (disposed) return;
        setSession(data.session);
        if (data.session.session_status === "COMPLETED") router.replace(`/friends/session/${params.token}/results`);
        if (!data.session.current_participant_id) router.replace(`/friends/join/${params.token}`);
      } catch (caught) {
        if (!disposed) setError(caught instanceof Error ? caught.message : "The session could not be loaded.");
      }
    };
    void load();
    const timer = window.setInterval(load, 3000);
    const client = getSupabaseBrowserClient();
    const channel = client?.channel(`friends:${params.token}`).on("broadcast", { event: "*" }, () => {
      void load();
    }).subscribe();
    return () => {
      disposed = true;
      window.clearInterval(timer);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [params.token, router]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const startCamera = async () => {
    setCameraState("loading");
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access requires a current browser.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("ready");
    } catch (caught) {
      setCameraState("error");
      setError(caught instanceof Error ? caught.message : "Camera permission was not granted.");
    }
  };

  const capture = async (replaceIndex: number | null = null) => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    if (!sourceWidth || !sourceHeight) {
      setError("The camera frame is not ready yet. Please try capturing again.");
      return;
    }

    const scale = Math.min(1, 1280 / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sourceWidth * scale);
    canvas.height = Math.round(sourceHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const photo = { id: crypto.randomUUID(), dataUrl, captureTimestamp: new Date().toISOString() };
    setPhotos((current) => {
      if (replaceIndex !== null) return current.map((item, index) => index === replaceIndex ? photo : item);
      return [...current, photo].slice(0, session?.photos_per_participant ?? 4);
    });
  };

  const beginCountdown = (replaceIndex: number | null = null) => {
    setRetakeIndex(replaceIndex);
    let remaining = 3;
    setCountdown(remaining);
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        setCountdown(null);
        void capture(replaceIndex);
        setRetakeIndex(null);
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const submitPhotos = async () => {
    if (!session) return;
    if (photos.length !== session.photos_per_participant) {
      setError(`Capture exactly ${session.photos_per_participant} photographs.`);
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    setError("");
    try {
      for (let index = 0; index < photos.length; index += 1) {
        const response = await fetch(`/api/friends/sessions/${params.token}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            photoIndex: index + 1,
            dataUrl: photos[index].dataUrl,
            captureTimestamp: photos[index].captureTimestamp,
          }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Photo ${index + 1} could not be uploaded.`);
        setUploadProgress(index + 1);
      }
      const submitResponse = await fetch(`/api/friends/sessions/${params.token}/submit`, { method: "POST" });
      const submitData = await submitResponse.json();
      if (!submitResponse.ok) throw new Error(submitData.error || "Your photos could not be submitted.");
      await broadcastFriendsEvent(params.token, "participant_submitted", { photoCount: photos.length });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      router.push(`/friends/session/${params.token}/waiting`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Upload failed. Retry submission.");
    } finally {
      setUploading(false);
    }
  };

  if (!session) return <main className="friends-page"><div className="friends-loading">Loading photobooth…</div></main>;
  const required = session.photos_per_participant;
  const currentParticipant = session.participants.find((participant) => participant.id === session.current_participant_id);
  const host = session.participants.find((participant) => participant.id === session.host_participant_id);
  const hostSubmitted = host?.participant_status === "SUBMITTED";
  const hostPhotos = currentParticipant?.participant_role === "FRIEND" && hostSubmitted
    ? session.photos
      .filter((photo) => photo.participant_id === host.id)
      .sort((a, b) => a.photo_index - b.photo_index)
    : [];
  const activePhotoIndex = Math.min(retakeIndex ?? photos.length, Math.max(0, required - 1)) + 1;
  return (
    <main className="friends-page">
      <nav className="friends-nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /></Link>
        <span style={{ fontSize: 12, color: "#777064" }}>{photos.length}/{required} photos</span>
      </nav>
      <div className="friends-shell">
        <div className="friends-heading"><h1>{session.session_name || "Friends photobooth"}</h1><p>Capture {required} photographs, preview them, and submit your set.</p></div>
        {error && <div className="friends-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}
        <div className="friends-camera-grid">
          <section className="friends-card">
            {currentParticipant?.participant_role === "FRIEND" && (
              <PoseReferenceGallery
                photos={hostPhotos}
                photoCount={required}
                hostName={host?.display_name ?? "your friend"}
                hostSubmitted={hostSubmitted}
                title={host?.display_name ? `Match ${host.display_name}’s pose!` : "Match your friend’s pose!"}
                description={`Pose ${activePhotoIndex} of ${required} is your reference for this shot. You can view the other poses below.`}
                activePhotoIndex={activePhotoIndex}
              />
            )}
            <div className={`friends-camera mirror`}>
              <video ref={videoRef} muted playsInline />
              {cameraState !== "ready" && (
                <div className="friends-countdown" style={{ fontSize: 18, textAlign: "center", padding: 20 }}>
                  {cameraState === "loading" ? "Opening camera…" : cameraState === "error" ? error : "Enable your camera"}
                </div>
              )}
              {countdown !== null && <div className="friends-countdown">{countdown}</div>}
            </div>
            {cameraState !== "ready" && <button className="friends-submit" style={{ marginTop: 12 }} onClick={startCamera} disabled={cameraState === "loading"}>{cameraState === "error" ? "Try camera again" : "Enable camera"}</button>}
            {cameraState === "ready" && countdown === null && photos.length < required && (
              <button className="friends-submit" style={{ marginTop: 12 }} onClick={() => beginCountdown(retakeIndex)} disabled={uploading}>Capture photo {photos.length + 1}</button>
            )}
          </section>
          <aside className="friends-card">
            <h2>Preview</h2>
            <div className="friends-photos">
              {photos.map((photo, index) => (
                <button className="friends-photo" key={photo.id} title="Retake this photo" onClick={() => { if (!uploading) beginCountdown(index); }}>
                  <Image src={photo.dataUrl} alt={`Photo ${index + 1}`} width={320} height={240} unoptimized />
                  <span>{index + 1} · Retake</span>
                </button>
              ))}
            </div>
            {uploading && <p>{uploadProgress}/{required} photos uploaded</p>}
            <div className="friends-capture-actions">
              <button className="friends-primary" disabled={uploading || photos.length !== required} onClick={submitPhotos}>{uploading ? "Uploading…" : "Submit photos"}</button>
              <button className="friends-secondary" disabled={uploading} onClick={() => setPhotos([])}>Clear</button>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
