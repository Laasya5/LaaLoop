"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, Video, Volume2 } from "lucide-react";
import { loadConfig, saveConfig } from "../session-store";
import { LayoutType, PhotoboothConfig } from "../types";

const layouts: { id: LayoutType; name: string }[] = [
  { id: "polaroids", name: "Polaroids" },
  { id: "strip", name: "Photo strip" },
  { id: "grid", name: "Grid" },
  { id: "scrapbook", name: "Scrapbook" },
  { id: "contact", name: "Contact sheet" },
  { id: "custom", name: "Custom" },
];

export default function StudioPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [config, setConfig] = useState<PhotoboothConfig>(loadConfig);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraState, setCameraState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState("");

  const update = (patch: Partial<PhotoboothConfig>) => {
    setConfig((current) => {
      const next = { ...current, ...patch };
      saveConfig(next);
      return next;
    });
  };

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const startCamera = async (deviceId?: string) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser does not support camera access. Try a current Chrome, Edge, Firefox, or Safari browser.");
      setCameraState("error");
      return;
    }
    setCameraState("loading");
    setError("");
    stopTracks();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          width: { ideal: config.quality === "1080p" ? 1920 : 1280 },
          height: { ideal: config.quality === "1080p" ? 1080 : 720 },
          aspectRatio: config.orientation === "portrait" ? 0.75 : 1.777,
        },
        audio: config.audio,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("ready");
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      setDevices(allDevices.filter((device) => device.kind === "videoinput"));
    } catch (caught) {
      const name = caught instanceof DOMException ? caught.name : "";
      const message = name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in your browser settings, then retry."
        : name === "NotFoundError"
          ? "No camera was found on this device."
          : name === "NotReadableError"
            ? "Your camera is busy in another app or tab."
            : "The camera could not be started. Check your device permissions and try again.";
      setError(message);
      setCameraState("error");
    }
  };

  useEffect(() => () => stopTracks(), []);

  return (
    <main className="studio-page">
      <nav className="studio-nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} priority /></Link>
        <span style={{ fontSize: 12, color: "#777064" }}>Studio setup</span>
      </nav>
      <div className="studio-grid">
        <section className="preview-column">
          <h1>Set the scene</h1>
          <div className={`camera-frame ${config.orientation}`}>
            <video ref={videoRef} muted playsInline className={config.mirror ? "mirror" : ""} />
            {cameraState !== "ready" && (
              <div className="camera-placeholder">
                <div className="camera-placeholder-inner">
                  <Camera size={34} />
                  <h2>{cameraState === "loading" ? "Opening camera…" : "Camera permission"}</h2>
                  <p>{cameraState === "error" ? error : "Your preview appears here. Camera access stays on this device."}</p>
                  {cameraState !== "loading" && <button className="enable-camera" onClick={() => startCamera()}>{cameraState === "error" ? "Try again" : "Enable camera"}</button>}
                </div>
              </div>
            )}
          </div>
          <div className="preview-tools">
            <button className={`tool-button ${config.mirror ? "active" : ""}`} onClick={() => update({ mirror: !config.mirror })}><RotateCcw size={16} /> Mirror</button>
            <button className={`tool-button ${config.audio ? "active" : ""}`} onClick={() => update({ audio: !config.audio })}><Volume2 size={16} /> Audio</button>
          </div>
        </section>

        <aside className="config-column">
          <h1>Make it yours</h1>
          {devices.length > 1 && (
            <div className="config-section">
              <h3>Camera</h3>
              <select className="device-select" onChange={(event) => startCamera(event.target.value)} aria-label="Camera device">
                {devices.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</option>)}
              </select>
            </div>
          )}
          <div className="config-section">
            <h3>Photo layout</h3>
            <div className="layout-grid">
              {layouts.map((layout) => (
                <button key={layout.id} className={`layout-option ${config.layout === layout.id ? "active" : ""}`} onClick={() => update({ layout: layout.id })}>
                  <span className={`layout-icon layout-icon-${layout.id}`} aria-hidden="true">
                    <i /><i /><i /><i />
                    {layout.id === "custom" && <b />}
                  </span>
                  {layout.name}
                </button>
              ))}
            </div>
          </div>
          <div className="config-section">
            <h3>Capture</h3>
            <div className="control-row">
              <label className="control">Photos<select value={config.photoCount} onChange={(e) => update({ photoCount: Number(e.target.value) })}><option>2</option><option>4</option><option>6</option><option>8</option></select></label>
              <label className="control">Interval<select value={config.interval} onChange={(e) => update({ interval: Number(e.target.value) })}><option value="2">2 sec</option><option value="4">4 sec</option><option value="6">6 sec</option><option value="10">10 sec</option></select></label>
            </div>
            <label className="control">Countdown<select value={config.countdown} onChange={(e) => update({ countdown: Number(e.target.value) })}><option value="0">No countdown</option><option value="3">3 seconds</option><option value="5">5 seconds</option><option value="10">10 seconds</option></select></label>
          </div>
          {error && <div className="error-banner">{error}</div>}
          <button className="start-button" disabled={cameraState !== "ready"} onClick={() => { saveConfig(config); router.push(`/studio/record/${crypto.randomUUID()}`); }}>
            <Video size={18} /> Start recording
          </button>
        </aside>
      </div>
    </main>
  );
}
