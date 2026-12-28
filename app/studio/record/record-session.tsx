"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { combineWithAudio, drawVideoCover, selectMimeType, startCanvasRenderer } from "../../composition";
import { loadConfig, setSessionResult } from "../../session-store";
import { CapturedPhoto } from "../../types";

export default function RecordSession() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const composedStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const stopRendererRef = useRef<(() => void) | null>(null);
  const photosRef = useRef<CapturedPhoto[]>([]);
  const captureIndexRef = useRef(0);
  const captureTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const stoppedRef = useRef(false);
  const startedAtRef = useRef(0);
  const [config] = useState(loadConfig);
  const [phase, setPhase] = useState<"starting" | "countdown" | "recording" | "error" | "stopping">("starting");
  const [countdown, setCountdown] = useState(config.countdown);
  const [elapsed, setElapsed] = useState(0);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);

  const clearTimers = () => {
    if (captureTimerRef.current !== null) window.clearTimeout(captureTimerRef.current);
    if (elapsedTimerRef.current !== null) window.clearInterval(elapsedTimerRef.current);
    captureTimerRef.current = null;
    elapsedTimerRef.current = null;
  };

  const capturePhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) throw new Error("The camera is not ready to capture a photo.");

    const canvas = document.createElement("canvas");
    canvas.width = config.quality === "1080p" ? 1280 : 960;
    canvas.height = config.orientation === "portrait"
      ? Math.round(canvas.width * 4 / 3)
      : Math.round(canvas.width * 9 / 16);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Photo capture is not supported by this browser.");
    ctx.save();
    if (config.mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    drawVideoCover(ctx, video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error("The photo could not be saved.")), "image/jpeg", 0.92);
    });
    const photo: CapturedPhoto = {
      id: crypto.randomUUID(),
      blob,
      dataUrl: URL.createObjectURL(blob),
      timestamp: Date.now(),
      captureTime: performance.now(),
    };
    if (stoppedRef.current || photosRef.current.length >= config.photoCount) {
      URL.revokeObjectURL(photo.dataUrl);
      return;
    }
    photosRef.current = [...photosRef.current, photo];
    setPhotos(photosRef.current);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 300);
  }, [config]);

  useEffect(() => {
    let disposed = false;
    let cameraStream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    stoppedRef.current = false;
    captureIndexRef.current = 0;
    photosRef.current = [];

    const finish = () => {
      if (disposed || !recorder) return;
      const actualMimeType = recorder.mimeType || chunks.find((chunk) => chunk.type)?.type || "video/webm";
      const blob = new Blob(chunks, { type: actualMimeType });
      if (!blob.size) {
        setError("The browser could not create a playable video. Try a current version of Chrome, Edge, or Safari.");
        setPhase("error");
        return;
      }
      const videoUrl = URL.createObjectURL(blob);
      setSessionResult({
        videoBlob: blob,
        videoUrl,
        mimeType: actualMimeType,
        photos: [...photosRef.current],
        config,
        duration: Math.round((performance.now() - startedAtRef.current) / 1000),
      });
      composedStreamRef.current?.getTracks().forEach((track) => track.stop());
      composedStreamRef.current = null;
      router.push("/results");
    };

    const beginRecording = (baseStream: MediaStream, canvas: HTMLCanvasElement) => {
      if (disposed || stoppedRef.current) return;
      try {
        const canvasStream = canvas.captureStream(30);
        const combined = combineWithAudio(canvasStream, baseStream, config.audio);
        composedStreamRef.current = combined;
        const mimeType = selectMimeType();
        const options: MediaRecorderOptions = {
          videoBitsPerSecond: config.quality === "1080p" ? 4_000_000 : 2_500_000,
        };
        try {
          recorder = new MediaRecorder(combined, mimeType ? { ...options, mimeType } : options);
        } catch (error) {
          if (!mimeType) throw error;
          recorder = new MediaRecorder(combined, options);
        }
        recorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        };
        recorder.onerror = () => {
          setError("Recording was interrupted. Check your camera connection and try again.");
          setPhase("error");
        };
        startedAtRef.current = performance.now();
        recorder.onstop = finish;
        recorder.start(1000);
        setPhase("recording");
        elapsedTimerRef.current = window.setInterval(() => {
          setElapsed(Math.floor((performance.now() - startedAtRef.current) / 1000));
        }, 250);

        const captureNext = async () => {
          captureTimerRef.current = null;
          if (disposed || stoppedRef.current || recorder?.state === "inactive") return;
          if (recorder?.state === "paused") {
            captureTimerRef.current = window.setTimeout(captureNext, 500);
            return;
          }
          if (captureIndexRef.current >= config.photoCount) return;
          captureIndexRef.current += 1;
          try {
            await capturePhoto();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "A photo could not be captured.");
          }
          if (captureIndexRef.current < config.photoCount && !disposed && !stoppedRef.current) {
            captureTimerRef.current = window.setTimeout(captureNext, config.interval * 1000);
          }
        };
        captureTimerRef.current = window.setTimeout(captureNext, 1000);
      } catch {
        setError("This browser could not start video recording. Try another supported browser.");
        setPhase("error");
      }
    };

    const initialize = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("This browser cannot access a camera. Use a current browser over HTTPS or localhost.");
        }
        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: config.quality === "1080p" ? 1920 : 1280 },
            height: { ideal: config.quality === "1080p" ? 1080 : 720 },
          },
          audio: config.audio,
        });
        if (disposed) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = cameraStream;
        const video = videoRef.current;
        if (!video) throw new Error("The camera preview could not be initialized.");
        video.srcObject = cameraStream;
        await video.play();
        if (disposed) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }

        const canvas = canvasRef.current;
        if (!canvas || typeof canvas.captureStream !== "function") {
          throw new Error("Canvas video recording is not supported by this browser.");
        }
        canvas.width = config.orientation === "portrait" ? 1080 : 1920;
        canvas.height = config.orientation === "portrait" ? 1440 : 1080;
        stopRendererRef.current = startCanvasRenderer(canvas, video, () => photosRef.current, config, () => {});

        if (typeof MediaRecorder === "undefined") throw new Error("This browser does not support video recording.");

        if (config.countdown === 0) {
          beginRecording(cameraStream, canvas);
          return;
        }
        setPhase("countdown");
        let remaining = config.countdown;
        setCountdown(remaining);
        const tick = () => {
          if (disposed || stoppedRef.current) return;
          remaining -= 1;
          setCountdown(remaining);
          if (remaining <= 0) beginRecording(cameraStream!, canvas);
          else window.setTimeout(tick, 1000);
        };
        window.setTimeout(tick, 1000);
      } catch (caught) {
        if (disposed) return;
        setError(caught instanceof Error ? caught.message : "The recording could not start.");
        setPhase("error");
      }
    };

    initialize();
    return () => {
      disposed = true;
      stoppedRef.current = true;
      clearTimers();
      stopRendererRef.current?.();
      if (recorder && recorder.state !== "inactive") recorder.stop();
      composedStreamRef.current?.getTracks().forEach((track) => track.stop());
      composedStreamRef.current = null;
      cameraStream?.getTracks().forEach((track) => track.stop());
    };
  }, [capturePhoto, config, router]);

  const togglePause = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === "recording") {
      recorder.pause();
      setPaused(true);
    } else if (recorder.state === "paused") {
      recorder.resume();
      setPaused(false);
    }
  };

  const handleStop = () => {
    if (phase !== "recording" && phase !== "countdown") return;
    stoppedRef.current = true;
    clearTimers();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      setPhase("stopping");
      recorderRef.current.stop();
      return;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    router.push("/studio");
  };

  const formatTime = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <main className="record-page">
      <header className="record-top">
        <Link href="/" className="brand" style={{ color: "white" }}>
          <Image className="brand-logo record-brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} priority />
        </Link>
        <div className="record-status"><span className="record-dot" /> {phase === "recording" ? "Recording" : phase === "countdown" ? "Get ready" : phase}</div>
      </header>
      <section className={`record-stage ${config.orientation}`}>
        <div className={`record-video-wrap ${config.orientation}`}>
          <video ref={videoRef} muted playsInline className={config.mirror ? "mirror" : ""} />
          {flash && <div className="record-flash" />}
          {phase === "countdown" && <div className="record-countdown">{countdown || "Smile!"}</div>}
          {phase === "error" && (
            <div className="record-countdown" style={{ fontSize: 20, textAlign: "center", padding: 30 }}>
              {error}<br /><Link href="/studio" style={{ color: "white", fontSize: 14 }}>Back to studio</Link>
            </div>
          )}
          <div className="record-meta">{formatTime(elapsed)} · {photos.length}/{config.photoCount}</div>
        </div>
        <aside className="record-photo-rail" aria-label="Captured photographs">
          <div className="record-rail-heading">Captured <span>{photos.length} / {config.photoCount}</span></div>
          <div className="record-rail-photos">
            {photos.map((photo, index) => (
              <div className="record-rail-photo" key={photo.id}>
                <Image src={photo.dataUrl} alt={`Captured photo ${index + 1}`} width={240} height={180} unoptimized />
                <span>{String(index + 1).padStart(2, "0")}</span>
              </div>
            ))}
            {photos.length === 0 && <p>Your photos will appear here as you go.</p>}
          </div>
        </aside>
      </section>
      <footer className="record-bottom">
        {(phase === "recording" || phase === "countdown") && <>
          {phase === "recording" && (
            <button className="pause-button" onClick={togglePause} aria-label={paused ? "Resume" : "Pause"}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          <button className="stop-button" onClick={handleStop}>
            <Square size={14} fill="currentColor" style={{ marginRight: 8 }} />
            {phase === "countdown" ? "Cancel" : "Stop & finish"}
          </button>
        </>}
      </footer>
      <canvas ref={canvasRef} style={{ display: "none" }} />
    </main>
  );
}
